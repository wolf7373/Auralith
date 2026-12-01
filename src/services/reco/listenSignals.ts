/**
 * On-device listening signals (Spotify's "stream ≥30s / skip <10s / save" idea, from this user's own plays only).
 * Stored in this browser under a new key; nothing leaves the device.
 */
import { artistKey, isLabelChannel } from './artistKey'

export type ListenOutcome = 'stream' | 'partial' | 'skip'

export interface ListenEvent {
  id: string
  artist: string
  outcome: ListenOutcome
  at: number
}

export interface ArtistStats {
  streams: number
  partials: number
  skips: number
}

export const SIGNALS_STORAGE_KEY = 'again-gain-reco-signals-v1'
const MAX_EVENTS = 500

/** A song counts as streamed after 30s (or half of a short song), as skipped before 10s. Natural end = streamed. */
export function classifyListen(listenedSec: number, durationSec: number, endedNaturally: boolean): ListenOutcome {
  if (endedNaturally) return 'stream'
  if (listenedSec >= 30 || (durationSec > 0 && listenedSec >= durationSec * 0.5)) return 'stream'
  if (listenedSec < 10) return 'skip'
  return 'partial'
}

export function loadListenEvents(): ListenEvent[] {
  try {
    const raw = localStorage.getItem(SIGNALS_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as ListenEvent[]).filter((e) => e && typeof e.id === 'string') : []
  } catch {
    return []
  }
}

export function recordListen(event: ListenEvent): void {
  try {
    const next = [...loadListenEvents(), event].slice(-MAX_EVENTS)
    localStorage.setItem(SIGNALS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: recommendations just get fewer signals.
  }
}

/** Per-artist counts. Label channels (T-Series, …) are left out: they are not one artist. */
export function artistStats(events: ListenEvent[]): Map<string, ArtistStats> {
  const map = new Map<string, ArtistStats>()
  for (const e of events) {
    if (isLabelChannel(e.artist)) continue
    const key = artistKey(e.artist)
    if (!key) continue
    const s = map.get(key) ?? { streams: 0, partials: 0, skips: 0 }
    if (e.outcome === 'stream') s.streams++
    else if (e.outcome === 'skip') s.skips++
    else s.partials++
    map.set(key, s)
  }
  return map
}

/** Ids skipped (<10s) at least twice and never streamed: the user doesn't want them back. */
export function rejectedTrackIds(events: ListenEvent[]): Set<string> {
  const skips = new Map<string, number>()
  const streamed = new Set<string>()
  for (const e of events) {
    if (e.outcome === 'stream') streamed.add(e.id)
    else if (e.outcome === 'skip') skips.set(e.id, (skips.get(e.id) ?? 0) + 1)
  }
  return new Set([...skips].filter(([id, n]) => n >= 2 && !streamed.has(id)).map(([id]) => id))
}
