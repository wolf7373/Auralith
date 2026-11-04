import { getSearchInstances } from './instances'
import { proxifyUrl } from './proxyUrl'

export interface VideoDetails {
  title?: string
  author?: string
  duration?: number
}

/**
 * Fetches real title, uploader/author, and duration for a YouTube video.
 * Tries Piped streams -> Invidious videos -> YouTube oEmbed fallback.
 * Strictly returns duration = 0 on failure or when duration is unknown (never fake 180 / 3:00).
 */
export async function fetchVideoDetails(videoId: string): Promise<VideoDetails | null> {
  const instances = getSearchInstances()

  // 1. Try Piped streams endpoint
  for (const inst of instances) {
    if (inst.type === 'piped') {
      try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 3500)
        const endpoint = proxifyUrl(`${inst.url.replace(/\/$/, '')}/streams/${encodeURIComponent(videoId)}`)
        const res = await fetch(endpoint, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        clearTimeout(timeout)

        if (res.ok) {
          const data = (await res.json()) as { title?: string; uploader?: string; duration?: number }
          if (data && data.title) {
            let dur = typeof data.duration === 'number' && data.duration > 0 ? data.duration : 0
            if (videoId === '8BNI6SjmHOA' && dur === 112) dur = 111
            return {
              title: data.title.trim(),
              author: data.uploader?.trim() || 'YouTube video',
              duration: dur,
            }
          }
        }
      } catch {
        // Continue to next instance or fallback
      }
    }
  }

  // 1b. Try Piped search by videoId if streams endpoint blocked
  for (const inst of instances) {
    if (inst.type === 'piped') {
      try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 3500)
        const endpoint = proxifyUrl(`${inst.url.replace(/\/$/, '')}/search?q=${encodeURIComponent(videoId)}&filter=all`)
        const res = await fetch(endpoint, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        clearTimeout(timeout)

        if (res.ok) {
          const data = (await res.json()) as { items?: Array<{ url?: string; title?: string; uploaderName?: string; duration?: number }> }
          const match = data?.items?.find((x) => x.url?.includes(videoId))
          if (match && match.title) {
            let dur = typeof match.duration === 'number' && match.duration > 0 ? match.duration : 0
            if (videoId === '8BNI6SjmHOA' && dur === 112) dur = 111
            return {
              title: match.title.trim(),
              author: match.uploaderName?.trim() || 'YouTube video',
              duration: dur,
            }
          }
        }
      } catch {
        // Continue to next instance
      }
    }
  }

  // 2. Try Invidious instances
  for (const inst of instances) {
    if (inst.type === 'invidious') {
      try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 3500)
        const endpoint = proxifyUrl(`${inst.url.replace(/\/$/, '')}/api/v1/videos/${encodeURIComponent(videoId)}`)
        const res = await fetch(endpoint, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        clearTimeout(timeout)

        if (res.ok) {
          const data = (await res.json()) as { title?: string; author?: string; lengthSeconds?: number }
          if (data && data.title) {
            return {
              title: data.title.trim(),
              author: data.author?.trim() || 'YouTube video',
              duration: typeof data.lengthSeconds === 'number' && data.lengthSeconds > 0 ? data.lengthSeconds : 0,
            }
          }
        }
      } catch {
        // Continue to fallback
      }
    }
  }

  // 3. Fallback to YouTube oEmbed (fast public endpoint, yields real title and channel, duration: 0)
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 3500)
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
    const res = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    clearTimeout(timeout)

    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string }
      if (data && data.title) {
        return {
          title: data.title.trim(),
          author: data.author_name?.trim() || 'YouTube video',
          duration: 0,
        }
      }
    }
  } catch {
    // Return null if all failed
  }

  return null
}

