import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'

export interface YouTubeOEmbedMeta {
  title: string
  author: string
}

const metaCache = new Map<string, YouTubeOEmbedMeta>()

/**
 * Fetches video title and author from YouTube's public oEmbed endpoint.
 * - Uses ~4s timeout via AbortController
 * - Deduplicates requests and caches results in-memory
 * - Never throws: returns null on network/CORS/parse failures
 */
export async function fetchYouTubeMeta(videoId: string): Promise<YouTubeOEmbedMeta | null> {
  const trimmedId = videoId?.trim()
  if (!trimmedId) return null

  const cached = metaCache.get(trimmedId)
  if (cached) {
    return cached
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 4000)

  try {
    const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(trimmedId)}&format=json`
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    })

    if (!res.ok) {
      return null
    }

    const data = (await res.json()) as { title?: unknown; author_name?: unknown }
    if (typeof data?.title !== 'string' || !data.title.trim()) {
      return null
    }

    const meta: YouTubeOEmbedMeta = {
      title: data.title.trim(),
      author:
        typeof data?.author_name === 'string' && data.author_name.trim()
          ? data.author_name.trim()
          : 'YouTube',
    }

    metaCache.set(trimmedId, meta)
    return meta
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Fetches oEmbed metadata for a YouTube video and updates playerStore & queueStore.
 * - Matching video ID check (ignores stale responses if track changed)
 * - Safe fallback to "YouTube video" / "YouTube" on network failure or CORS block
 */
export async function fetchAndApplyYouTubeMeta(
  trackId: string,
  videoId: string
): Promise<void> {
  const meta = await fetchYouTubeMeta(videoId)
  const title = meta?.title?.trim() || 'YouTube video'
  const artist = meta?.author?.trim() || 'YouTube'

  // Update current track in playerStore ONLY if it matches the expected track and videoId
  const current = usePlayerStore.getState().currentTrack
  if (current && current.id === trackId && current.youtubeVideoId === videoId) {
    usePlayerStore.getState().updateTrackMeta(trackId, { title, artist })
  }

  // Update all instances in queueStore (up next / history)
  useQueueStore.getState().updateTrackMeta(trackId, { title, artist })
}

/**
 * Resets in-memory metadata cache (useful for tests or cache busting).
 */
export function clearYouTubeMetaCache(): void {
  metaCache.clear()
}
