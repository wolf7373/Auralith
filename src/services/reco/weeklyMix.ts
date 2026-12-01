/**
 * "For you this week": a mix built from this user's top artists, new every Monday (ISO week).
 * Songs already in history stay out, so the mix is new songs only. Cached per week in localStorage.
 */
import type { Track } from '../../types'
import type { HistoryItem, TrackSnapshot } from '../../stores/libraryTypes'
import { snapshotToTrack, toTrackSnapshot } from '../../stores/libraryTypes'
import { useLibraryStore } from '../../stores/libraryStore'
import { artistKey, isLabelChannel, titleKeys, trackIdForms } from './artistKey'
import { artistStats, loadListenEvents, type ListenEvent } from './listenSignals'

export const WEEKLY_MIX_STORAGE_KEY = 'again-gain-weekly-mix-v1'
export const MIX_SIZE = 20
export const MIX_SEEDS = 4
export const MIX_PER_SEED = 7
/** Distinct songs in history before a mix is built. */
export const MIX_MIN_HISTORY = 3
const MAX_PER_ARTIST = 3

interface StoredMix {
  week: string
  builtAt: number
  tracks: TrackSnapshot[]
}

/** ISO-8601 week, e.g. "2026-W49". Weeks start on Monday. */
export function isoWeekKey(date: Date = new Date()): string {
  const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((t.getTime() - yearStart) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export function distinctHistoryCount(history: HistoryItem[]): number {
  return new Set(history.map((h) => h.track.id)).size
}

/**
 * Seeds: one recent song from each of the top artists (streams + 2 × liked + plays in history; artists skipped
 * more than streamed are left out). Channels like T-Series are not artists, so if too few real artists are found,
 * the most recent songs fill the rest.
 */
export function pickMixSeeds(history: HistoryItem[], events: ListenEvent[], liked: TrackSnapshot[], max = MIX_SEEDS): Track[] {
  const stats = artistStats(events)
  const score = new Map<string, number>()
  const seedFor = new Map<string, TrackSnapshot>()
  const add = (snap: TrackSnapshot, points: number) => {
    if (isLabelChannel(snap.artist)) return
    const key = artistKey(snap.artist)
    if (!key) return
    score.set(key, (score.get(key) ?? 0) + points)
    if (!seedFor.has(key)) seedFor.set(key, snap)
  }
  history.forEach((h) => add(h.track, 0.5))
  liked.filter((t) => !t.deletedAt).forEach((t) => add(t, 2))
  stats.forEach((s, key) => score.set(key, (score.get(key) ?? 0) + s.streams))

  const seeds = [...score.entries()]
    .filter(([key]) => seedFor.has(key))
    .filter(([key]) => {
      const s = stats.get(key)
      return !s || s.skips <= s.streams
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([key]) => snapshotToTrack(seedFor.get(key)!))

  const ids = new Set(seeds.map((s) => s.id))
  for (const h of history) {
    if (seeds.length >= max) break
    if (!ids.has(h.track.id)) {
      ids.add(h.track.id)
      seeds.push(snapshotToTrack(h.track))
    }
  }
  return seeds
}

/** Round-robin over the per-seed lists, so one artist does not fill the top of the mix. */
export function interleaveMix(lists: Track[][], size = MIX_SIZE): Track[] {
  const out: Track[] = []
  const ids = new Set<string>()
  const titles = new Set<string>()
  const perArtist = new Map<string, number>()
  const knownArtists = new Set(lists.flat().map((t) => (isLabelChannel(t.artist) ? '' : artistKey(t.artist))).filter(Boolean))
  const longest = Math.max(0, ...lists.map((l) => l.length))
  for (let i = 0; i < longest && out.length < size; i++) {
    for (const list of lists) {
      const t = list[i]
      if (!t || out.length >= size) continue
      const forms = trackIdForms(t)
      if (forms.some((id) => ids.has(id))) continue
      const tKeys = titleKeys(t.title, t.artist, knownArtists)
      if (tKeys.some((k) => titles.has(k))) continue
      const aKey = isLabelChannel(t.artist) ? '' : artistKey(t.artist)
      if (aKey && (perArtist.get(aKey) ?? 0) >= MAX_PER_ARTIST) continue
      forms.forEach((id) => ids.add(id))
      tKeys.forEach((k) => titles.add(k))
      if (aKey) perArtist.set(aKey, (perArtist.get(aKey) ?? 0) + 1)
      out.push(t)
    }
  }
  return out
}

export function loadWeeklyMix(week: string): Track[] | null {
  try {
    const raw = localStorage.getItem(WEEKLY_MIX_STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as StoredMix
    if (stored.week !== week || !Array.isArray(stored.tracks) || stored.tracks.length === 0) return null
    return stored.tracks.map(snapshotToTrack)
  } catch {
    return null
  }
}

export function saveWeeklyMix(week: string, tracks: Track[]): void {
  try {
    const stored: StoredMix = { week, builtAt: Date.now(), tracks: tracks.map(toTrackSnapshot) }
    localStorage.setItem(WEEKLY_MIX_STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Storage full or blocked: the mix is rebuilt next time.
  }
}

export function clearWeeklyMix(): void {
  try {
    localStorage.removeItem(WEEKLY_MIX_STORAGE_KEY)
  } catch {
    // ignore
  }
}

/** Builds this week's mix (network: related videos + artist searches) and caches it. Empty list = nothing found. */
export async function buildWeeklyMix(now: Date = new Date()): Promise<Track[]> {
  const { history, likedTracks } = useLibraryStore.getState()
  const seeds = pickMixSeeds(history, loadListenEvents(), likedTracks)
  if (seeds.length === 0) return []
  const { buildRadio } = await import('./radio')
  const lists = await Promise.all(
    seeds.map((seed) =>
      buildRadio(seed, { count: MIX_PER_SEED, excludeAllHistory: true, ignoreRecentArtists: true, now }).catch(() => [])
    )
  )
  const mix = interleaveMix(lists)
  if (mix.length > 0) saveWeeklyMix(isoWeekKey(now), mix)
  return mix
}
