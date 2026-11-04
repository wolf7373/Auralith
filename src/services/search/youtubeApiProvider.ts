import type { RawTrackCandidate } from './filter'

interface YouTubeApiItem {
  id?: { videoId?: string }
  snippet?: {
    title?: string
    channelTitle?: string
    thumbnails?: {
      high?: { url?: string }
      medium?: { url?: string }
      default?: { url?: string }
    }
  }
}

/**
 * Optional fallback provider using the official YouTube Data API v3.
 * Strictly used ONLY if VITE_YOUTUBE_API_KEY is configured in the environment.
 * If key is missing or empty, it skips quietly without throwing or making any requests.
 */
export async function queryYouTubeDataApi(
  query: string,
  timeoutMs = 4000
): Promise<RawTrackCandidate[]> {
  const envKey =
    typeof process !== 'undefined' && process.env ? process.env.VITE_YOUTUBE_API_KEY : undefined
  const metaKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_YOUTUBE_API_KEY
      : undefined
  const apiKey = (envKey || metaKey || '').trim()
  if (!apiKey) {
    return []
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=${encodeURIComponent(
      query
    )}&key=${encodeURIComponent(apiKey)}`

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) {
      return []
    }

    const data = (await res.json()) as { items?: YouTubeApiItem[] }
    const items = data.items || []

    return items
      .filter((item) => item.id?.videoId)
      .map((item) => {
        const thumbs = item.snippet?.thumbnails
        const thumbUrl = thumbs?.high?.url || thumbs?.medium?.url || thumbs?.default?.url
        return {
          videoId: item.id?.videoId,
          title: item.snippet?.title,
          author: item.snippet?.channelTitle,
          thumbnail: thumbUrl,
          duration: 0,
        }
      })
  } catch {
    return []
  } finally {
    clearTimeout(timeoutId)
  }
}

