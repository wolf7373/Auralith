import { useState, useCallback, useRef } from 'react'
import type { SpotifyCollection, SpotifyImportTrack } from '../../services/search/types'
import { executeSearch } from '../../services/search'
import { pickBestAudioFallback } from '../../services/playback/audioFallbackGuard'
import { getCachedThumb, setCachedThumb, fetchTrackThumbnail } from '../../services/search/spotifyThumbResolver'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { toast } from '../ui'
import type { Track } from '../../types'

export function spotifyImportTrackToTrack(
  t: SpotifyImportTrack,
  resolvedThumb?: string,
  createdAt = Date.now(),
): Track {
  const candidate = resolvedThumb || getCachedThumb(t.id) || t.thumbnailUrl
  const safeThumb = candidate && !candidate.includes('mosaic.scdn.co') ? candidate : undefined
  return {
    id: t.id.startsWith('spotify:') ? t.id : `spotify:${t.id}`,
    title: t.title,
    artist: t.artist,
    duration: t.duration,
    sourceType: 'youtube',
    youtubeVideoId: '',
    thumbnailUrl: safeThumb,
    createdAt,
  }
}

export function useSpotifyImport() {
  const [resolvingTrackId, setResolvingTrackId] = useState<string | null>(null)
  const [notFoundTrackIds, setNotFoundTrackIds] = useState<string[]>([])
  const [resolvedThumbs, setResolvedThumbs] = useState<Record<string, string>>({})
  const inFlightRef = useRef<Set<string>>(new Set())

  const resolveTrack = async (t: SpotifyImportTrack): Promise<Track | null> => {
    try {
      const q = `${t.title} ${t.artist}`
      const res = await executeSearch(q)
      const best = pickBestAudioFallback(t.title, t.artist, res.results, t.duration)
      if (best) {
        if (best.thumbnailUrl) {
          setCachedThumb(t.id, best.thumbnailUrl)
          setResolvedThumbs((prev) => ({ ...prev, [t.id]: best.thumbnailUrl! }))
          useQueueStore.getState().updateTrackThumbnails({ [t.id]: best.thumbnailUrl })
          useLibraryStore.getState().updateLibraryTrackThumbnails({ [t.id]: best.thumbnailUrl })
        }
        return {
          id: `spotify:${t.id}`,
          title: t.title,
          artist: t.artist,
          duration: best.duration || t.duration,
          sourceType: 'youtube',
          youtubeVideoId: best.youtubeVideoId,
          thumbnailUrl: best.thumbnailUrl,
          createdAt: Date.now(),
        }
      }
    } catch {
      // Resolution error
    }
    return null
  }

  const handlePlaySpotifyTrack = async (
    target: SpotifyImportTrack,
    allTracks: SpotifyImportTrack[] = []
  ) => {
    setResolvingTrackId(target.id)
    const resolved = await resolveTrack(target)
    setResolvingTrackId(null)

    if (!resolved) {
      setNotFoundTrackIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]))
      const nextIdx = allTracks.findIndex((t) => t.id === target.id) + 1
      if (nextIdx > 0 && nextIdx < allTracks.length && allTracks[nextIdx]) {
        void handlePlaySpotifyTrack(allTracks[nextIdx]!, allTracks)
      }
      return
    }

    void usePlayerStore.getState().playTrack(resolved)

    // Prefetch next 3 tracks with concurrency 2
    const currentIdx = allTracks.findIndex((t) => t.id === target.id)
    if (currentIdx !== -1) {
      const next3 = allTracks.slice(currentIdx + 1, currentIdx + 4)
      let idx = 0
      const runWorker = async () => {
        while (idx < next3.length) {
          const item = next3[idx++]
          if (!item) continue
          await resolveTrack(item)
        }
      }
      void Promise.all([runWorker(), runWorker()])
    }
  }

  const handlePlayAll = async (collection: SpotifyCollection) => {
    if (collection.tracks.length === 0 || !collection.tracks[0]) return
    const queueTracks: Track[] = collection.tracks.map((t, idx) =>
      spotifyImportTrackToTrack(t, undefined, Date.now() + idx),
    )
    useQueueStore.getState().setQueue(queueTracks, 0)
    void handlePlaySpotifyTrack(collection.tracks[0]!, collection.tracks)
  }

  const handleAddAllToQueue = async (collection: SpotifyCollection) => {
    const existingQueue = useQueueStore.getState().queue
    const existingIds = new Set(existingQueue.map((t) => t.id))
    let added = 0
    for (const t of collection.tracks) {
      const queueId = t.id.startsWith('spotify:') ? t.id : `spotify:${t.id}`
      if (!existingIds.has(queueId)) {
        useQueueStore.getState().addToQueue(spotifyImportTrackToTrack(t, undefined, Date.now() + added))
        existingIds.add(queueId)
        added++
      }
    }
    toast.info(`Added ${added} tracks to queue`)
  }

  const loadVisibleThumbnails = useCallback(async (tracks: SpotifyImportTrack[]) => {
    const cached: Record<string, string> = {}
    const pending: SpotifyImportTrack[] = []
    for (const t of tracks) {
      if (t.thumbnailUrl || inFlightRef.current.has(t.id)) continue
      const hit = getCachedThumb(t.id)
      if (hit) {
        cached[t.id] = hit
      } else if (pending.length < 25) {
        inFlightRef.current.add(t.id)
        pending.push(t)
      }
    }
    if (Object.keys(cached).length > 0) {
      setResolvedThumbs((prev) => ({ ...cached, ...prev }))
      useQueueStore.getState().updateTrackThumbnails(cached)
      useLibraryStore.getState().updateLibraryTrackThumbnails(cached)
    }
    const batch: Record<string, string> = {}
    let idx = 0
    const worker = async () => {
      while (idx < pending.length) {
        const item = pending[idx++]
        if (!item) continue
        const thumb = await fetchTrackThumbnail(item.title, item.artist)
        if (thumb) {
          setCachedThumb(item.id, thumb)
          batch[item.id] = thumb
        }
      }
    }
    await Promise.all([worker(), worker()])
    if (Object.keys(batch).length > 0) {
      setResolvedThumbs((prev) => ({ ...prev, ...batch }))
      useQueueStore.getState().updateTrackThumbnails(batch)
      useLibraryStore.getState().updateLibraryTrackThumbnails(batch)
    }
  }, [])

  return {
    resolvingTrackId,
    notFoundTrackIds,
    resolvedThumbs,
    handlePlaySpotifyTrack,
    handlePlayAll,
    handleAddAllToQueue,
    loadVisibleThumbnails,
  }
}
