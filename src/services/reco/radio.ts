/**
 * Radio: songs like `seed`, picked for this user. Stage 1 (candidates.ts) → stages 2-4 (rank.ts).
 */
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { useQueueStore } from '../../stores/queueStore'
import { artistKey, isLabelChannel, titleKey } from './artistKey'
import { artistStats, loadListenEvents, rejectedTrackIds } from './listenSignals'
import { getDaypart } from './daypart'
import { gatherCandidates } from './candidates'
import { rankCandidates, type RankContext } from './rank'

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
  now?: Date
}

export function buildRankContext(seed: Track | null, opts: RadioOptions): RankContext {
  const now = opts.now ?? new Date()
  const { history, likedTracks } = useLibraryStore.getState()
  const queue = useQueueStore.getState().queue
  const events = loadListenEvents()
  const cutoff = now.getTime() - RECENT_WINDOW_MS
  const heard = opts.excludeAllHistory ? history : history.filter((h) => h.playedAt >= cutoff)

  const excludeIds = new Set<string>([...queue.map((t) => t.id), ...heard.map((h) => h.track.id)])
  rejectedTrackIds(events).forEach((id) => excludeIds.add(id))
  for (const id of opts.extraExcludeIds ?? []) excludeIds.add(id)
  if (seed) excludeIds.add(seed.id)

  const excludeTitleKeys = new Set(
    [...queue.map((t) => t.title), ...heard.map((h) => h.track.title), seed?.title ?? '']
      .map(titleKey)
      .filter(Boolean)
  )

  const recentArtistKeys = opts.ignoreRecentArtists
    ? []
    : history.slice(0, 8).reverse().map((h) => artistKey(h.track.artist))
  if (seed && !opts.ignoreRecentArtists && recentArtistKeys[recentArtistKeys.length - 1] !== artistKey(seed.artist)) {
    recentArtistKeys.push(artistKey(seed.artist))
  }

  const likedArtistCounts = new Map<string, number>()
  for (const t of likedTracks) {
    if (isLabelChannel(t.artist)) continue
    const key = artistKey(t.artist)
    likedArtistCounts.set(key, (likedArtistCounts.get(key) ?? 0) + 1)
  }

  return {
    excludeIds,
    excludeTitleKeys,
    recentArtistKeys,
    stats: artistStats(events),
    likedArtistCounts,
    daypart: getDaypart(now),
  }
}

export async function buildRadio(seed: Track, opts: RadioOptions): Promise<Track[]> {
  const { history, likedTracks } = useLibraryStore.getState()
  const candidates = await gatherCandidates(seed, history, likedTracks)
  return rankCandidates(candidates, buildRankContext(seed, opts), opts.count)
}
