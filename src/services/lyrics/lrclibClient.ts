import type { Track } from '../../types'
import type { LyricsData } from './types'
import { cleanLyricsTitle, cleanLyricsArtist } from './titleCleaner'
import { parseLrc } from './lrcParser'
import { proxifyUrl } from '../search/proxyUrl'

export interface LrclibResponse {
  id?: number
  name?: string
  trackName?: string
  artistName?: string
  albumName?: string
  duration?: number
  instrumental?: boolean
  plainLyrics?: string | null
  syncedLyrics?: string | null
}

const LRCLIB_BASE_URL = 'https://lrclib.net'

/**
 * Computes match score between query track and candidate lyrics from LRCLIB.
 * Duration within +-3s receives a major bonus.
 */
export function scoreLyricsCandidate(
  originalTitle: string,
  originalArtist: string,
  originalDuration: number | undefined,
  candidate: LrclibResponse
): number {
  let score = 0
  const candTitle = (candidate.trackName || candidate.name || '').toLowerCase()
  const candArtist = (candidate.artistName || '').toLowerCase()
  const cleanTitle = cleanLyricsTitle(originalTitle).toLowerCase()
  const cleanArtist = cleanLyricsArtist(originalArtist).toLowerCase()

  // Title match
  if (candTitle === cleanTitle) {
    score += 40
  } else if (candTitle.includes(cleanTitle) || cleanTitle.includes(candTitle)) {
    score += 25
  }

  // Artist match
  if (candArtist === cleanArtist) {
    score += 30
  } else if (candArtist.includes(cleanArtist) || cleanArtist.includes(candArtist)) {
    score += 20
  }

  // Duration match (must check original audio duration, not video duration)
  if (originalDuration && originalDuration > 0 && candidate.duration && candidate.duration > 0) {
    const diff = Math.abs(originalDuration - candidate.duration)
    if (diff <= 3) {
      score += 30
    } else if (diff <= 8) {
      score += 15
    } else if (diff <= 15) {
      score += 5
    }
  }

  // Prefer synced lyrics over plain
  if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 0) {
    score += 10
  }

  return score
}

function splitArtists(artist: string): string[] {
  return artist
    .split(/[,&/]|feat\.|\bft\b/i)
    .map((a) => a.trim())
    .filter((a) => a.length > 0)
}

/**
 * Searches LRCLIB for up to 8 matching lyric candidates.
 * Used by the manual "Find lyrics" modal.
 */
export async function searchLrclibCandidates(
  query: string,
  timeoutMs = 5000
): Promise<LrclibResponse[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const url = proxifyUrl(`${LRCLIB_BASE_URL}/api/search?q=${encodeURIComponent(trimmed)}`)
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return []
    const list = (await res.json()) as LrclibResponse[]
    if (!Array.isArray(list)) return []
    return list.filter((x) => x.syncedLyrics || x.plainLyrics).slice(0, 8)
  } catch {
    return []
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Fetches lyrics for a track from LRCLIB using the query variants chain:
 * primary artist -> all artists individually -> clean title -> /api/search?q=title artist -> q=title.
 * Duration gate: +-15%. If diff > 8s, marked as approximate.
 */
export async function fetchLyricsFromLrclib(
  track: Track,
  timeoutMs = 6000
): Promise<LyricsData> {
  const title = cleanLyricsTitle(track.title)
  const artist = cleanLyricsArtist(track.artist)
  const duration = track.duration

  if (!title) {
    return { status: 'none', lines: [] }
  }

  const artists = splitArtists(artist)
  const primaryArtist = artists[0] || artist
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    let candidate: LrclibResponse | null = null

    // 1. Try /api/get for each artist with duration, then without duration
    for (const art of artists) {
      if (candidate) break
      if (duration && duration > 0) {
        try {
          const p = new URLSearchParams({ track_name: title, artist_name: art, duration: String(Math.round(duration)) })
          const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/get?${p.toString()}`), { signal: controller.signal })
          if (res.ok) {
            const data = (await res.json()) as LrclibResponse
            if (data?.syncedLyrics || data?.plainLyrics) candidate = data
          }
        } catch {
          // Ignore individual artist get error
        }
      }

      if (!candidate) {
        try {
          const p = new URLSearchParams({ track_name: title, artist_name: art })
          const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/get?${p.toString()}`), { signal: controller.signal })
          if (res.ok) {
            const data = (await res.json()) as LrclibResponse
            if (data?.syncedLyrics || data?.plainLyrics) candidate = data
          }
        } catch {
          // Ignore get fallback error
        }
      }
    }

    // 2. Try /api/search with track_name and artist_name
    if (!candidate) {
      for (const art of artists) {
        if (candidate) break
        try {
          const p = new URLSearchParams({ track_name: title, artist_name: art })
          const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/search?${p.toString()}`), { signal: controller.signal })
          if (res.ok) {
            const list = (await res.json()) as LrclibResponse[]
            if (Array.isArray(list) && list.length > 0) {
              const withLrc = list.filter((x) => x.syncedLyrics || x.plainLyrics)
              if (withLrc.length > 0) {
                if (duration && duration > 0) {
                  withLrc.sort((a, b) => Math.abs((a.duration || 0) - duration) - Math.abs((b.duration || 0) - duration))
                }
                candidate = withLrc[0] || null
              }
            }
          }
        } catch {
          // Ignore search error
        }
      }
    }

    // 3. Fallback to /api/search with q
    if (!candidate) {
      const queries = [`${title} ${primaryArtist}`, title]
      for (const q of queries) {
        if (candidate) break
        try {
          const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/search?q=${encodeURIComponent(q)}`), { signal: controller.signal })
          if (res.ok) {
            const list = (await res.json()) as LrclibResponse[]
            if (Array.isArray(list) && list.length > 0) {
              const withLrc = list.filter((x) => x.syncedLyrics || x.plainLyrics)
              if (withLrc.length > 0) {
                if (duration && duration > 0) {
                  withLrc.sort((a, b) => Math.abs((a.duration || 0) - duration) - Math.abs((b.duration || 0) - duration))
                }
                candidate = withLrc[0] || null
              }
            }
          }
        } catch {
          // Ignore query search error
        }
      }
    }

    if (!candidate) return { status: 'none', lines: [] }

    const candArtist = (candidate.artistName || '').toLowerCase()
    const candDuration = candidate.duration
    let isApproximate = false

    // Artist verification: candidate must match at least one artist in the query list
    const hasArtistMatch = artists.some((art) => {
      const a = art.toLowerCase().trim()
      return a.length > 0 && (candArtist.includes(a) || a.includes(candArtist))
    })

    if (!hasArtistMatch) {
      isApproximate = true
    }

    if (duration && duration > 0 && candDuration && candDuration > 0) {
      const diff = Math.abs(duration - candDuration)
      if (diff > 8) isApproximate = true
    }

    if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 0) {
      const lines = parseLrc(candidate.syncedLyrics)
      if (lines.length > 0) {
        return {
          status: 'synced',
          lines,
          plainText: candidate.plainLyrics || undefined,
          trackName: candidate.trackName || candidate.name,
          artistName: candidate.artistName,
          duration: candidate.duration,
          approximate: isApproximate,
        }
      }
    }

    if (candidate.plainLyrics && candidate.plainLyrics.trim().length > 0) {
      return {
        status: 'plain',
        lines: [],
        plainText: candidate.plainLyrics,
        trackName: candidate.trackName || candidate.name,
        artistName: candidate.artistName,
        duration: candidate.duration,
        approximate: isApproximate,
      }
    }

    return { status: 'none', lines: [] }
  } catch {
    return { status: 'none', lines: [] }
  } finally {
    clearTimeout(timeoutId)
  }
}
