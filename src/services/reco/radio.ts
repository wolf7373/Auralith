/**
 * Radio: songs like `seed`, picked for this user. Stage 1 (candidates.ts) → stages 2-4 (rank.ts).
 */
import type { Track } from '../../types'
import type { HistoryItem, TrackSnapshot } from '../../stores/libraryTypes'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { useLibraryStore } from '../../stores/libraryStore'
import { useQueueStore } from '../../stores/queueStore'
import { artistKey, isLabelChannel, titleKeys, trackIdForms } from './artistKey'
import { artistStats, loadListenEvents, rejectedTrackIds } from './listenSignals'
import { getDaypart } from './daypart'
import { gatherCandidates } from './candidates'
import { rankCandidates, streakKeyOf, type RankContext } from './rank'

/** A song heard within this window does not come back in the Radio. */
export const RECENT_WINDOW_MS = 2 * 60 * 60 * 1000

export interface RadioOptions {
  count: number
  /** More ids to keep out (e.g. songs already picked for another part of a mix). */
  extraExcludeIds?: Iterable<string>
  /** Keep out every song in history, not just the last 2 hours (Discover-style mixes). */
  excludeAllHistory?: boolean
  /** No artist cooldown (a mix is not played right after the recent songs, so their artists may come back). */
  ignoreRecentArtists?: boolean
  /** Songs in the queue may come back (a mood mix replaces the queue instead of adding to it). */
  ignoreQueue?: boolean
  now?: Date
}

/**
 * The songs that play right before the Radio's new ones, oldest first: recent history, the seed (now playing),
 * then whatever is still queued after it (Radio songs go at the end of the queue).
 */
function songsBefore(seed: Track | null, history: HistoryItem[], queue: Track[], currentIndex: number): Track[] {
  const played: Track[] = history.slice(0, 8).reverse().map((h) => snapshotToTrack(h.track))
  if (!seed) return played
  if (played[played.length - 1]?.id !== seed.id) played.push(seed)
  const upcoming = queue[currentIndex]?.id === seed.id ? queue.slice(currentIndex + 1) : []
  return [...played, ...upcoming]
}

export function buildRankContext(seed: Track | null, opts: RadioOptions): RankContext {
  const now = opts.now ?? new Date()
  const { history, likedTracks } = useLibraryStore.getState()
  const { queue, currentIndex } = useQueueStore.getState()
  const events = loadListenEvents()
  const cutoff = now.getTime() - RECENT_WINDOW_MS
  const heard = (opts.excludeAllHistory ? history : history.filter((h) => h.playedAt >= cutoff)).map((h) => h.track)
  const known: Array<Track | TrackSnapshot> = [...(opts.ignoreQueue ? [] : queue), ...heard, ...(seed ? [seed] : [])]

  const excludeIds = new Set<string>(known.flatMap(trackIdForms))
  rejectedTrackIds(events).forEach((id) => excludeIds.add(id))
  for (const id of opts.extraExcludeIds ?? []) excludeIds.add(id)

  const recentArtistKeys = opts.ignoreRecentArtists
    ? []
    : songsBefore(seed, history, queue, currentIndex).map((t) => streakKeyOf(t.artist))

  const likedArtistCounts = new Map<string, number>()
  for (const t of likedTracks) {
    if (t.deletedAt || isLabelChannel(t.artist)) continue
    const key = artistKey(t.artist)
    likedArtistCounts.set(key, (likedArtistCounts.get(key) ?? 0) + 1)
  }

  const stats = artistStats(events)
  const knownArtistKeys = new Set([...known.map((t) => streakKeyOf(t.artist)), ...stats.keys(), ...likedArtistCounts.keys()])
  knownArtistKeys.delete('')
  const excludeTitleKeys = new Set(known.flatMap((t) => titleKeys(t.title, t.artist, knownArtistKeys)))

  const knownSongs = known.map((t) => ({ title: t.title, artist: t.artist }))
  return {
    excludeIds, excludeTitleKeys, recentArtistKeys, stats, likedArtistCounts, knownArtistKeys, knownSongs, daypart: getDaypart(now),
  }
}

export async function buildRadio(seed: Track, opts: RadioOptions): Promise<Track[]> {
  const { history, likedTracks } = useLibraryStore.getState()
  const liked = likedTracks.filter((t) => !t.deletedAt) // un-liked songs stay in the list with deletedAt
  const candidates = await gatherCandidates(seed, history, liked)
  return rankCandidates(candidates, buildRankContext(seed, opts), opts.count)
}
