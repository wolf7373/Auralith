import { executeSearch } from './index'

const THUMB_CACHE_KEY = 'again-gain-spotify-thumbs'

export function getCachedThumb(trackId: string): string | null {
  try {
    const raw = localStorage.getItem(THUMB_CACHE_KEY)
    if (!raw) return null
    const cache = JSON.parse(raw) as Record<string, string>
    return cache[trackId] || null
  } catch {
    return null
  }
}

export function setCachedThumb(trackId: string, url: string): void {
  try {
    const raw = localStorage.getItem(THUMB_CACHE_KEY)
    const cache = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    cache[trackId] = url
    localStorage.setItem(THUMB_CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore quota errors
  }
}

export async function fetchTrackThumbnail(title: string, artist: string): Promise<string | null> {
  try {
    const res = await executeSearch(`${title} ${artist}`)
    const first = res.results.find((r) => r.thumbnailUrl)
    return first?.thumbnailUrl || null
  } catch {
    return null
  }
}

