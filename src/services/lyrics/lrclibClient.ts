import type { Track } from '../../types'
import type { LyricsData, LyricsGrade } from './types'
import { cleanLyricsTitle, cleanLyricsArtist } from './titleCleaner'
import { parseLrc } from './lrcParser'
import { proxifyUrl } from '../search/proxyUrl'
import { fetchVideoCaptions } from './captionsClient'
import { getPastedLyrics } from './pastedLyrics'
import { hasNonLatinScript } from './transliterate'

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

export function normalizeSpelling(text: string): string {
  if (!text) return ''
  return text
    .toLowerCase()
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/oo+/g, 'u')
    .replace(/([a-z])\1+/g, '$1')
}

export function levenshteinDistance(s1: string, s2: string): number {
  if (s1 === s2) return 0
  if (s1.length === 0) return s2.length
  if (s2.length === 0) return s1.length

  const d: number[][] = []
  for (let i = 0; i <= s1.length; i++) {
    d[i] = [i]
  }
  for (let j = 0; j <= s2.length; j++) {
    d[0]![j] = j
  }

  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1
      d[i]![j] = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + cost
      )
    }
  }
  return d[s1.length]![s2.length]!
}

function splitArtists(artist: string): string[] {
  return artist
    .split(/[,&/]|feat\.|\bft\b/i)
    .map((a) => a.trim())
    .filter((a) => a.length > 0)
}

/**
 * Computes match score between query track and candidate lyrics from LRCLIB.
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

  // Duration match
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

  // Bonus (+5) for pure Latin script candidate within duration tolerance
  const sample = (candidate.syncedLyrics || candidate.plainLyrics || '').slice(0, 300)
  if (sample && !hasNonLatinScript(sample)) {
    score += 5
  }

  return score
}

/**
 * Fetches candidate pool from LRCLIB using multiple query variants.
 * Deduplicates and returns up to 20 candidates.
 */
export async function fetchLyricsCandidatesPool(
  track: Track,
  timeoutMs = 6000
): Promise<LrclibResponse[]> {
  const title = cleanLyricsTitle(track.title)
  const artist = cleanLyricsArtist(track.artist)
  if (!title) return []

  const artists = splitArtists(artist)
  const primaryArtist = artists[0] || artist
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  const candidateMap = new Map<string, LrclibResponse>()

  const addCandidates = (list: LrclibResponse[]) => {
    for (const c of list) {
      if (!c.syncedLyrics && !c.plainLyrics) continue
      const key = c.id
        ? `id:${c.id}`
        : `${(c.trackName || c.name || '').toLowerCase()}::${(c.artistName || '').toLowerCase()}::${c.duration || 0}`
      if (!candidateMap.has(key)) {
        candidateMap.set(key, c)
      }
    }
  }

  try {
    // Exact lookup: /api/get with track_name, artist_name, and duration
    try {
      const getParams = new URLSearchParams({ track_name: title, artist_name: primaryArtist })
      if (track.duration && track.duration > 0) {
        getParams.set('duration', String(Math.round(track.duration)))
      }
      const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/get?${getParams.toString()}`), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          addCandidates(data)
        } else if (data && typeof data === 'object') {
          addCandidates([data as LrclibResponse])
        }
      }
    } catch {
      // Continue to search variants
    }

    // Variant 1: /api/search with track_name and artist_name
    for (const art of artists.slice(0, 3)) {
      if (candidateMap.size >= 20) break
      try {
        const p = new URLSearchParams({ track_name: title, artist_name: art })
        const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/search?${p.toString()}`), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            addCandidates(data)
          } else if (data && typeof data === 'object') {
            addCandidates([data as LrclibResponse])
          }
        }
      } catch {
        // Continue to next variant
      }
    }

    // Variant 2: /api/search with track_name only (title only, without artist)
    if (candidateMap.size < 20) {
      try {
        const p = new URLSearchParams({ track_name: title })
        const res = await fetch(proxifyUrl(`${LRCLIB_BASE_URL}/api/search?${p.toString()}`), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            addCandidates(data)
          } else if (data && typeof data === 'object') {
            addCandidates([data as LrclibResponse])
          }
        }
      } catch {
        // Continue to query variants
      }
    }

    // Variant 3: /api/search with q="cleanTitle primaryArtist", q="cleanTitle", q="normTitle"
    const normTitle = normalizeSpelling(title)
    const searchQueries = [`${title} ${primaryArtist}`, title]
    if (normTitle && normTitle !== title.toLowerCase()) {
      searchQueries.push(normTitle)
    }
    if (track.title !== title) {
      searchQueries.push(track.title)
    }

    for (const q of searchQueries) {
      if (candidateMap.size >= 20) break
      try {
        const res = await fetch(
          proxifyUrl(`${LRCLIB_BASE_URL}/api/search?q=${encodeURIComponent(q)}`),
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        )
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            addCandidates(data)
          } else if (data && typeof data === 'object') {
            addCandidates([data as LrclibResponse])
          }
        }
      } catch {
        // Continue to next query
      }
    }
  } finally {
    clearTimeout(timeoutId)
  }

  return Array.from(candidateMap.values()).slice(0, 20)
}

/**
 * Evaluates candidate pool against the currently playing duration and returns best match.
 * Synced > plain, minimal duration diff, fuzzy title/artist match.
 */
export function pickBestCandidate(
  candidates: LrclibResponse[],
  playingDuration: number | undefined,
  title: string,
  artist: string,
  preferRoman = false
): {
  candidate: LrclibResponse | null
  grade: LyricsGrade
  durationDiff: number
} {
  const valid = candidates.filter((c) => c.syncedLyrics || c.plainLyrics)
  if (valid.length === 0) {
    return { candidate: null, grade: 'mismatch', durationDiff: 0 }
  }

  const cleanTitle = cleanLyricsTitle(title).toLowerCase()
  const cleanArtist = cleanLyricsArtist(artist).toLowerCase()
  const origArtistTokens = Array.from(
    new Set(
      cleanArtist
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2)
    )
  )

  const cleanTitleWords = Array.from(
    new Set(
      cleanTitle
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2)
    )
  )

  const scored = valid.map((c) => {
    let score = 0
    const candTitle = (c.trackName || c.name || '').toLowerCase()
    const candArtist = (c.artistName || '').toLowerCase()

    // Title gate: candidate title must match all significant words of core title (with fuzzy Levenshtein <= 1 on normalized spelling)
    if (cleanTitleWords.length > 0) {
      const candTitleNorm = candTitle.replace(/[^\p{L}\p{N}\s]/gu, ' ')
      const candTitleWordList = candTitleNorm
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2)
      const candTitleWordSet = new Set(candTitleWordList)

      const passesGate = cleanTitleWords.every((w) => {
        if (candTitleNorm.includes(w) || candTitleWordSet.has(w)) return true
        const normW = normalizeSpelling(w)
        if (candTitleNorm.includes(normW)) return true
        return candTitleWordList.some((cw) => {
          const normCW = normalizeSpelling(cw)
          if (normW === normCW) return true
          return levenshteinDistance(normW, normCW) <= 1
        })
      })

      if (!passesGate) {
        return { candidate: c, score: -1000 }
      }
    }

    const candDiff =
      playingDuration && playingDuration > 0 && c.duration && c.duration > 0
        ? Math.abs(playingDuration - c.duration)
        : 0

    // Artist token match check
    const candArtistTokens = candArtist
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2)
    const candArtistTokenSet = new Set(candArtistTokens)

    const hasFuzzyArtistMatch =
      origArtistTokens.length === 0 ||
      origArtistTokens.some((origW) => {
        if (candArtist.includes(origW) || candArtistTokenSet.has(origW)) return true
        const normOrig = normalizeSpelling(origW)
        if (candArtist.includes(normOrig)) return true
        return candArtistTokens.some((candW) => {
          const normCand = normalizeSpelling(candW)
          if (normOrig === normCand) return true
          return levenshteinDistance(normOrig, normCand) <= 1
        })
      })

    // WRONG-SONG GUARD:
    // title-only/q-only candidate tabhi accept jab (koi artist token fuzzy match) YA (duration diff <= 5s)
    const durationMatchesStrict =
      playingDuration && playingDuration > 0 && c.duration && c.duration > 0 && candDiff <= 5
    const hasDifferentArtist = candArtist.trim().length > 0 && !hasFuzzyArtistMatch
    if (hasDifferentArtist && !durationMatchesStrict) {
      return { candidate: c, score: -1000 }
    }

    // 1. Prefer synced lyrics strongly
    if (c.syncedLyrics && c.syncedLyrics.trim().length > 0) {
      score += 100
    }

    // 2. Duration match relative to playing duration
    if (playingDuration && playingDuration > 0 && c.duration && c.duration > 0) {
      if (candDiff <= 2) {
        score += 80 - candDiff * 5
      } else if (candDiff <= 8) {
        score += 40 - candDiff * 2
      } else if (candDiff <= 20) {
        score += 10 - (candDiff - 8)
      } else {
        score -= Math.min(50, (candDiff - 20) * 2)
      }
    }

    // 3. Title match
    if (candTitle === cleanTitle) {
      score += 40
    } else if (candTitle.includes(cleanTitle) || cleanTitle.includes(candTitle)) {
      score += 20
    }

    // 4. Same title ke kai artists mein artist-match wala prefer
    if (hasFuzzyArtistMatch && origArtistTokens.length > 0) {
      score += 70
    } else if (hasDifferentArtist) {
      score -= 30
    }

    // 5. Script preference: Latin first (Spotify-style Roman) > Devanagari > Shahmukhi
    const lrcText = c.syncedLyrics || c.plainLyrics || ''
    const isLatinLyrics = lrcText.length > 0 && !hasNonLatinScript(lrcText)
    const isDevanagariLyrics = /[\u0900-\u097F]/.test(lrcText)
    const isShahmukhiLyrics = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(lrcText)
    const isWithinDuration = !playingDuration || candDiff <= 8

    if (isLatinLyrics && Boolean(c.syncedLyrics) && isWithinDuration) {
      score += 60
    } else if (isLatinLyrics) {
      score += preferRoman ? 25 : 20
    } else if (isDevanagariLyrics && Boolean(c.syncedLyrics) && isWithinDuration) {
      score += 45
    }

    if (isShahmukhiLyrics) {
      score -= 40
    }

    return { candidate: c, score }
  })

  const eligible = scored.filter((s) => s.score > 0)
  eligible.sort((a, b) => b.score - a.score)
  const best = eligible[0]?.candidate || null

  if (!best) {
    return { candidate: null, grade: 'mismatch', durationDiff: 0 }
  }

  const diff =
    playingDuration && playingDuration > 0 && best.duration && best.duration > 0
      ? Math.abs(playingDuration - best.duration)
      : 0

  let grade: LyricsGrade = 'exact'
  if (playingDuration && playingDuration > 0 && best.duration && best.duration > 0) {
    if (diff <= 2) {
      grade = 'exact'
    } else if (diff <= 8) {
      grade = 'approximate'
    } else {
      grade = 'mismatch'
    }
  }

  return { candidate: best, grade, durationDiff: diff }
}

/**
 * Searches LRCLIB for matching candidates for manual lookup.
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
 * Fetches lyrics through the fallback chain:
 * 1. Saved per-track pasted lyrics (localStorage)
 * 2. LRCLIB candidate pool + auto-sync selection
 * 3. Video captions (YouTube captions parsed to VTT)
 * 4. Empty state (none)
 */
export async function fetchLyricsFromLrclib(
  track: Track,
  playingDuration?: number,
  timeoutMs = 6000
): Promise<LyricsData> {
  // 1. Check pasted lyrics
  const pasted = getPastedLyrics(track.id)
  if (pasted) {
    return pasted
  }

  const title = cleanLyricsTitle(track.title)
  const artist = cleanLyricsArtist(track.artist)
  const duration = playingDuration && playingDuration > 0 ? playingDuration : track.duration

  // 2. Fetch LRCLIB candidates pool
  const candidates = await fetchLyricsCandidatesPool(track, timeoutMs)

  if (candidates.length > 0) {
    const { candidate, grade, durationDiff } = pickBestCandidate(
      candidates,
      duration,
      title,
      artist
    )

    if (candidate) {
      const isApprox = grade !== 'exact'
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
            approximate: isApprox,
            grade,
            source: 'lrclib',
            durationDiff,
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
          approximate: isApprox,
          grade,
          source: 'lrclib',
          durationDiff,
        }
      }
    }
  }

  // 3. Fallback: YouTube video captions
  const videoId = track.youtubeVideoId || track.audioVideoId
  if (videoId) {
    try {
      const captions = await fetchVideoCaptions(videoId, false, Math.min(timeoutMs, 4000))
      if (captions && captions.lines.length >= 3) {
        return {
          status: 'synced',
          lines: captions.lines,
          plainText: captions.lines.map((l) => l.text).join('\n'),
          trackName: track.title,
          artistName: track.artist,
          duration,
          approximate: true,
          grade: 'approximate',
          source: 'captions',
          durationDiff: 0,
          captionsLabel: captions.label,
        }
      }
    } catch {
      // Ignore captions error
    }
  }

  // 4. No lyrics found
  return { status: 'none', lines: [] }
}
