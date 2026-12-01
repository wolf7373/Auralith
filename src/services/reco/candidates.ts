/**
 * Stage 1 of the Radio: candidate songs from three sources.
 *   related → YouTube's own "up next" list for the seed video (titles and ids only, through the search proxy;
 *             no audio is read or downloaded)
 *   artist  → a normal song search for the seed's artist
 *   history → songs this user played around the seed, and liked songs by the same artist
 */
import type { Track } from '../../types'
import type { HistoryItem, TrackSnapshot } from '../../stores/libraryTypes'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { getSearchInstances } from '../search/instances'
import { getEligibleInstances } from '../search/instanceHealth'
import { proxifyUrl } from '../search/proxyUrl'
import { isStrictMusicCandidate, toSearchResult, type RawTrackCandidate } from '../search/filter'
import { executeSearch } from '../search/searchService'
import { artistKey, isLabelChannel } from './artistKey'
import type { Candidate } from './rank'

const RELATED_TIMEOUT_MS = 4000
const MAX_INSTANCE_TRIES = 5

interface InvidiousRelated {
  recommendedVideos?: Array<{ videoId?: string; title?: string; author?: string; lengthSeconds?: number }>
}
interface PipedRelated {
  relatedStreams?: Array<{ url?: string; title?: string; uploaderName?: string; duration?: number; type?: string }>
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), RELATED_TIMEOUT_MS)
  try {
    const res = await fetch(proxifyUrl(url), { signal: controller.signal, headers: { Accept: 'application/json' } })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function toRaw(type: 'piped' | 'invidious', data: InvidiousRelated | PipedRelated | null): RawTrackCandidate[] {
  if (!data) return []
  if (type === 'invidious') {
    return ((data as InvidiousRelated).recommendedVideos ?? []).map((v) => ({
      videoId: v.videoId, title: v.title, author: v.author, duration: v.lengthSeconds,
    }))
  }
  return ((data as PipedRelated).relatedStreams ?? [])
    .filter((s) => !s.type || s.type === 'stream')
    .map((s) => ({
      videoId: new URLSearchParams((s.url ?? '').split('?')[1] ?? '').get('v'),
      title: s.title, author: s.uploaderName, duration: s.duration,
    }))
}

/**
 * YouTube's related videos for `videoId`, first instance that answers with any wins. Instances are tried in the
 * search's health order (healthy and fast first, tripped ones skipped). Only read: this is another endpoint than
 * search, so its answers don't change the search's health records.
 */
export async function fetchRelatedTracks(videoId: string): Promise<Track[]> {
  for (const inst of getEligibleInstances(getSearchInstances()).slice(0, MAX_INSTANCE_TRIES)) {
    const base = inst.url.replace(/\/$/, '')
    const url = inst.type === 'invidious'
      ? `${base}/api/v1/videos/${encodeURIComponent(videoId)}?fields=recommendedVideos`
      : `${base}/streams/${encodeURIComponent(videoId)}`
    const raw = toRaw(inst.type, await fetchJson<InvidiousRelated & PipedRelated>(url))
    const tracks = raw.filter((r) => isStrictMusicCandidate(r, 'songs')).map(toSearchResult)
    if (tracks.length > 0) return tracks
  }
  return []
}

export async function fetchArtistTracks(artist: string): Promise<Track[]> {
  if (isLabelChannel(artist)) return []
  try {
    const res = await executeSearch(`${artist.replace(/\s*-\s*topic$/i, '')} songs`, 'songs')
    return res.results
  } catch {
    return []
  }
}

/** Songs played right before/after the seed in history, then liked songs by the seed's artist. */
export function historyCandidates(seed: Track, history: HistoryItem[], liked: TrackSnapshot[]): Track[] {
  const out: Track[] = []
  const idx = history.findIndex((h) => h.track.id === seed.id)
  if (idx >= 0) {
    for (const n of [history[idx - 1], history[idx + 1], history[idx - 2], history[idx + 2]]) {
      if (n) out.push(snapshotToTrack(n.track))
    }
  }
  const key = artistKey(seed.artist)
  if (key && !isLabelChannel(seed.artist)) {
    liked.filter((t) => !t.deletedAt && artistKey(t.artist) === key).slice(0, 5).forEach((t) => out.push(snapshotToTrack(t)))
  }
  return out
}

export async function gatherCandidates(seed: Track, history: HistoryItem[], liked: TrackSnapshot[]): Promise<Candidate[]> {
  const [related, byArtist] = await Promise.all([
    seed.youtubeVideoId || seed.audioVideoId
      ? fetchRelatedTracks((seed.audioVideoId || seed.youtubeVideoId)!)
      : Promise.resolve([]),
    fetchArtistTracks(seed.artist),
  ])
  const tag = (tracks: Track[], source: Candidate['source']) =>
    tracks.map((track, rank) => ({ track, source, rank }))
  return [
    ...tag(related, 'related'),
    ...tag(byArtist.slice(0, 15), 'artist'),
    ...tag(historyCandidates(seed, history, liked), 'history'),
  ]
}
