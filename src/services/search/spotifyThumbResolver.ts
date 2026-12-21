import { executeSearch } from './index'
import { runWithImportLimit } from './importConcurrency'

const THUMB_CACHE_KEY = 'again-gain-spotify-thumbs'

export function getCachedThumb(trackId: string): string | null {
  try {
    const raw = localStorage.getItem(THUMB_CACHE_KEY)
    if (!raw) return null
    const cache = JSON.parse(raw) as Record<string, string>
    const rawId = trackId.replace(/^spotify:/, '')
    const url = cache[trackId] || cache[rawId] || cache[`spotify:${rawId}`] || null
    return url && !url.includes('mosaic.scdn.co') ? url : null
  } catch {
    return null
  }
}

export function setCachedThumb(trackId: string, url: string): void {
  if (!url || url.includes('mosaic.scdn.co')) return
  try {
    const raw = localStorage.getItem(THUMB_CACHE_KEY)
    const cache = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    cache[trackId] = url
    localStorage.setItem(THUMB_CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore quota errors
  }
}

export async function fetchTrackThumbnail(
  title: string,
  artist: string,
  signal?: AbortSignal,
): Promise<string | null> {
  if (signal?.aborted) return null
  try {
    return await runWithImportLimit(async (s) => {
      if (s?.aborted) return null
      const res = await executeSearch(`${title} ${artist}`)
      if (s?.aborted) return null
      const first = res.results.find((r) => r.thumbnailUrl && !r.thumbnailUrl.includes('mosaic.scdn.co'))
      return first?.thumbnailUrl || null
    }, signal)
  } catch {
    return null
  }
}

