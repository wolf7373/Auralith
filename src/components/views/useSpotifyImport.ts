import { useState } from 'react'
import type { SpotifyCollection, SpotifyImportTrack } from '../../services/search/types'
import { executeSearch } from '../../services/search'
import { pickBestAudioFallback } from '../../services/playback/audioFallbackGuard'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import type { Track } from '../../types'

export function useSpotifyImport() {
  const [resolvingTrackId, setResolvingTrackId] = useState<string | null>(null)
  const [notFoundTrackIds, setNotFoundTrackIds] = useState<string[]>([])
  const [resolvedThumbs, setResolvedThumbs] = useState<Record<string, string>>({})

  const resolveTrack = async (t: SpotifyImportTrack): Promise<Track | null> => {
    try {
      const q = `${t.title} ${t.artist}`
      const res = await executeSearch(q)
      const best = pickBestAudioFallback(t.title, t.artist, res.results, t.duration)
      if (best) {
        if (best.thumbnailUrl) {
          setResolvedThumbs((prev) => ({ ...prev, [t.id]: best.thumbnailUrl! }))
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
    const queueTracks: Track[] = collection.tracks.map((t, idx) => ({
      id: t.id.startsWith('spotify:') ? t.id : `spotify:${t.id}`,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      sourceType: 'youtube',
      youtubeVideoId: '',
      thumbnailUrl: t.thumbnailUrl || collection.coverUrl,
      createdAt: Date.now() + idx,
    }))
    useQueueStore.getState().setQueue(queueTracks, 0)
    void handlePlaySpotifyTrack(collection.tracks[0]!, collection.tracks)
  }

  const handleAddAllToQueue = async (collection: SpotifyCollection) => {
    const existingQueue = useQueueStore.getState().queue
    const existingIds = new Set(existingQueue.map((t) => t.id))
    for (const t of collection.tracks) {
      const queueId = t.id.startsWith('spotify:') ? t.id : `spotify:${t.id}`
      if (!existingIds.has(queueId)) {
        useQueueStore.getState().addToQueue({
          id: queueId,
          title: t.title,
          artist: t.artist,
          duration: t.duration,
          sourceType: 'youtube',
          youtubeVideoId: '',
          thumbnailUrl: t.thumbnailUrl || collection.coverUrl,
          createdAt: Date.now(),
        })
        existingIds.add(queueId)
      }
    }
  }

  return {
    resolvingTrackId,
    notFoundTrackIds,
    resolvedThumbs,
    handlePlaySpotifyTrack,
    handlePlayAll,
    handleAddAllToQueue,
  }
}
