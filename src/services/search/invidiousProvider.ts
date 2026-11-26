import { type RawTrackCandidate, isDateString } from './filter'
import type { SearchMode } from './types'
import { proxifyUrl } from './proxyUrl'

interface InvidiousItem {
  type?: string
  videoId?: string
  title?: string
  author?: string
  authorVerified?: boolean
  lengthSeconds?: number
  videoThumbnails?: Array<{ url?: string; quality?: string }>
}

export async function queryInvidiousInstance(
  instanceUrl: string,
  query: string,
  timeoutMs = 4000,
  mode: SearchMode = 'videos',
  page = 1,
  signal?: AbortSignal
): Promise<RawTrackCandidate[]> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const typeParam = mode === 'videos' ? '&type=video' : ''
    const pageParam = page > 1 ? `&page=${page}` : ''
    const endpoint = `${instanceUrl.replace(/\/$/, '')}/api/v1/search?q=${encodeURIComponent(query)}${typeParam}${pageParam}`
    const res = await fetch(proxifyUrl(endpoint), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) {
      throw new Error(`Invidious returned HTTP ${res.status}`)
    }

    const data = (await res.json()) as InvidiousItem[]
    if (!Array.isArray(data)) {
      throw new Error('Invidious did not return an array')
    }

    return data
      .filter((item) => item.type === 'video' || (!item.type && item.videoId))
      .map((item) => {
        const thumb =
          item.videoThumbnails?.find((t) => t.quality === 'high' || t.quality === 'medium')
            ?.url || item.videoThumbnails?.[0]?.url
        const rawAuthor = item.author?.trim()
        const author = isDateString(rawAuthor) ? undefined : rawAuthor

        return {
          videoId: item.videoId,
          title: item.title,
          author,
          duration: typeof item.lengthSeconds === 'number' ? item.lengthSeconds : undefined,
          thumbnail: thumb,
          channelVerified: Boolean(item.authorVerified),
        }
      })
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onAbort)
  }
}

