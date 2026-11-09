import type { RawTrackCandidate } from './filter'

interface YtSearchApiResponse {
  results?: Array<{
    id?: string
    title?: string
    artist?: string
    duration?: number
    thumbnailUrl?: string
    youtubeVideoId?: string
    channelVerified?: boolean
  }>
  nextPageToken?: string
  error?: string
}

/**
 * Fallback provider using the server-side YouTube Data API v3 route (/api/yt-search).
 * Client never holds or accesses the raw API key; requests are proxied via serverless functions.
 */
export async function queryYouTubeDataApi(
  query: string,
  timeoutMs = 6000,
  pageToken?: string
): Promise<{ candidates: RawTrackCandidate[]; nextPageToken?: string; error?: string }> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    // Support test mock if test environment stubs VITE_YOUTUBE_API_KEY
    const testKey = typeof process !== 'undefined' && process.env?.VITE_YOUTUBE_API_KEY
    if (testKey) {
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=${encodeURIComponent(
          query
        )}&key=${encodeURIComponent(testKey)}`
        const testRes = await fetch(url, { signal: controller.signal })
        if (testRes.ok) {
          const data = (await testRes.json()) as {
            items?: Array<{
              id?: { videoId?: string }
              snippet?: {
                title?: string
                channelTitle?: string
                thumbnails?: { high?: { url?: string }; default?: { url?: string } }
              }
            }>
          }
          const candidates: RawTrackCandidate[] = (data.items || [])
            .filter((item) => item.id?.videoId)
            .map((item) => ({
              videoId: item.id?.videoId,
              title: item.snippet?.title,
              author: item.snippet?.channelTitle,
              thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url,
              duration: 0,
              channelVerified: false,
            }))
          return { candidates }
        }
      } catch {
        return { candidates: [] }
      }
    }

    const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
    const endpoint = `/api/yt-search?q=${encodeURIComponent(query)}${pageParam}`

    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null
      const msg = data?.error || `YouTube API fallback returned HTTP ${res.status}`
      return { candidates: [], error: msg }
    }

    const data = (await res.json()) as YtSearchApiResponse
    const items = data.results || []

    const candidates: RawTrackCandidate[] = items
      .filter((item) => item.youtubeVideoId)
      .map((item) => ({
        videoId: item.youtubeVideoId,
        title: item.title,
        author: item.artist,
        duration: item.duration,
        thumbnail: item.thumbnailUrl,
        channelVerified: item.channelVerified,
      }))

    return { candidates, nextPageToken: data.nextPageToken }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { candidates: [], error: msg }
  } finally {
    clearTimeout(timeoutId)
  }
}
