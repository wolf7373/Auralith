import { type RawTrackCandidate, isDateString } from './filter'
import type { SearchMode } from './types'
import { proxifyUrl } from './proxyUrl'

function extractVideoIdFromUrl(url?: string): string | null {
  if (!url) return null
  const match = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/)
  if (match && match[1]) return match[1]
  const clean = url.replace(/^\/watch\?v=/, '').split('&')[0]
  if (clean && /^[a-zA-Z0-9_-]{11}$/.test(clean)) return clean
  return null
}

interface PipedItem {
  url?: string
  type?: string
  title?: string
  uploaderName?: string
  uploaderVerified?: boolean
  uploadedDate?: string
  duration?: number
  thumbnail?: string
}

export interface PipedQueryResult {
  candidates: RawTrackCandidate[]
  nextpage?: string
}

function mapPipedItems(items: PipedItem[]): RawTrackCandidate[] {
  return items
    .filter((item) => item.type === 'stream' || (item.url && item.url.includes('/watch?v=')))
    .map((item) => {
      const rawAuthor = item.uploaderName?.trim()
      const author = isDateString(rawAuthor) ? undefined : rawAuthor
      return {
        videoId: extractVideoIdFromUrl(item.url),
        title: item.title,
        author,
        duration: typeof item.duration === 'number' ? item.duration : undefined,
        thumbnail: item.thumbnail,
        channelVerified: Boolean(item.uploaderVerified),
      }
    })
}

export async function queryPipedWithNextPage(
  instanceUrl: string,
  query: string,
  timeoutMs = 4000,
  mode: SearchMode = 'songs',
  signal?: AbortSignal
): Promise<PipedQueryResult> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const filterParam = mode === 'videos' ? 'music_videos' : 'music_songs'
    const endpoint = `${instanceUrl.replace(/\/$/, '')}/search?q=${encodeURIComponent(query)}&filter=${filterParam}`
    const res = await fetch(proxifyUrl(endpoint), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) throw new Error(`Piped returned HTTP ${res.status}`)

    const data = (await res.json()) as PipedItem[] | { items?: PipedItem[]; nextpage?: string }
    const items = Array.isArray(data) ? data : data.items || []
    const nextpage = !Array.isArray(data) && typeof data.nextpage === 'string' ? data.nextpage : undefined

    return { candidates: mapPipedItems(items), nextpage }
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onAbort)
  }
}

export async function queryPipedNextPage(
  instanceUrl: string,
  nextpage: string,
  query: string,
  timeoutMs = 4000,
  mode: SearchMode = 'songs'
): Promise<PipedQueryResult> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const filterParam = mode === 'videos' ? 'music_videos' : 'music_songs'
    const endpoint = `${instanceUrl.replace(/\/$/, '')}/nextpage/search?nextpage=${encodeURIComponent(nextpage)}&q=${encodeURIComponent(query)}&filter=${filterParam}`
    const res = await fetch(proxifyUrl(endpoint), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) throw new Error(`Piped nextpage returned HTTP ${res.status}`)

    const data = (await res.json()) as PipedItem[] | { items?: PipedItem[]; nextpage?: string }
    const items = Array.isArray(data) ? data : data.items || []
    const nextToken = !Array.isArray(data) && typeof data.nextpage === 'string' ? data.nextpage : undefined

    return { candidates: mapPipedItems(items), nextpage: nextToken }
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function queryPipedInstance(
  instanceUrl: string,
  query: string,
  timeoutMs = 4000,
  mode: SearchMode = 'songs'
): Promise<RawTrackCandidate[]> {
  const res = await queryPipedWithNextPage(instanceUrl, query, timeoutMs, mode)
  return res.candidates
}
