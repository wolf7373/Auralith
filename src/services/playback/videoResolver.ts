import type { Track } from '../../types'
import { getSearchInstances } from '../search/instances'
import { getEligibleInstances } from '../search/instanceHealth'
import { raceInstancesInWaves } from '../search/instanceWaves'
import { proxifyUrl } from '../search/proxyUrl'
import { isValidVideoId, isTopicChannel, isDateString } from '../search/filter'
import { computeRelevanceScore } from '../search/fuzzy'
import { isRecognizedLabelOrArtist } from './labels'
import { isOnline } from '../network/onlineStatus'

export interface ResolvedOfficialVideo {
  videoId: string
  title: string
  channel: string
  duration: number
  score: number
  tier?: 'A' | 'B' | 'C'
  channelVerified?: boolean
  rejectedCandidates?: Array<{ title: string; channel: string; reason: string }>
}

import { useSettingsStore } from '../../stores/settingsStore'

export interface CandidateItem {
  videoId: string
  title: string
  channel: string
  duration: number
  channelVerified?: boolean
}

/**
 * An official video that passed every gate except duration (e.g. a film cut: Ruaan YRF "Full Song" 187s vs the
 * song's 258s). Not played on its own (it would cut the song), but offered with one click ("Video dekho").
 */
export interface OfficialVideoCut {
  videoId: string
  title: string
  channel: string
  duration: number
}

export type ResolverOverride =
  | { mode: 'audio' }
  | {
      mode: 'video'
      videoId: string
      title?: string
      channel?: string
      tier?: 'A' | 'B' | 'C'
      /** Set by "Video dekho": this video is an official film cut of `duration`s ("Poora gaana" goes back). */
      cut?: { duration: number }
    }

const CACHE_STORAGE_KEY = 'again-gain-video-resolver-cache'
const OVERRIDES_STORAGE_KEY = 'again-gain-video-resolver-overrides'

export const OFFICIAL_VIDEO_INDICATOR =
  /\b(official\s*(music\s*)?video|full\s*video\s*(song)?|video\s*song)\b/i

/** A "no official video" verdict is retried after this long: search instances are flaky and give partial results. */
const NEGATIVE_CACHE_TTL_MS = 6 * 60 * 60 * 1000

export const TIER_B_FORBIDDEN_CHANNELS = [
  'lyrics',
  'lyrical',
  'lyric',
  'karaoke',
  'cover',
  'fan',
  'status',
  'edits',
  'mix',
  'reels',
] as const

export const VERSION_GUARD_WORDS = [
  'jhankar',
  'reprise',
  'unplugged',
  'acoustic',
  'version',
  'mix',
  'remix',
  'mashup',
  'remake',
  'cover',
  'lofi',
  'slowed',
  'reverb',
  'live',
  'lyric',
  'lyrics',
  'lyrical',
  'audio',
  'karaoke',
  'instrumental',
  '8d',
  'bass',
  'jukebox',
  'status',
  'shorts',
  'reaction',
  '- topic',
] as const

import { cleanTrackTitle, cleanArtistName, levenshtein } from './cleanUtils'
export { cleanTrackTitle, cleanArtistName, levenshtein }

export function extractFilmName(rawTitle: string): string | null {
  if (!rawTitle) return null
  const m = rawTitle.match(/(?:from|film|movie)\s*["“']?([^"”')\]]+)/i)
  if (m && m[1]) {
    return m[1].replace(/["'”]/g, '').trim()
  }
  return null
}

export function checkTitleGate(
  originalTitle: string,
  candidateTitle: string
): { pass: boolean; reason?: string } {
  const coreTitle = cleanTrackTitle(originalTitle)
  const coreWords = coreTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0)

  if (coreWords.length === 0) return { pass: true }

  const candidateWords = candidateTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0)

  for (const word of coreWords) {
    const matched = candidateWords.some((cw) => {
      if (cw === word) return true
      if (word.length <= 2) return false
      if (Math.abs(cw.length - word.length) > 1) return false
      return levenshtein(word, cw) <= 1
    })
    if (!matched) {
      return {
        pass: false,
        reason: `Title Gate failed: missing word "${word}" in candidate title`,
      }
    }
  }

  // Reject foreign songs that merely contain the core words as a scattered subset:
  // e.g. "Bhagwan Hai Kahan Re Tu" contains "tu", "hai", "kahan" but starts with completely different song title word "bhagwan"
  const quotedMatch = candidateTitle.match(/['"“]([^'"”]+)['"”]/)
  const primaryTitleSection = quotedMatch ? quotedMatch[1] : candidateTitle.split(/\s*[-|–—:]\s*/)[0]
  if (primaryTitleSection) {
    const primaryWords = primaryTitleSection
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)

    const IGNORED_TITLE_TOKENS = new Set([
      'full',
      'video',
      'song',
      'songs',
      'music',
      'official',
      'audio',
      'lyric',
      'lyrics',
      'lyrical',
      'version',
      'soundtrack',
      'track',
      'original',
      'film',
      'movie',
      'feat',
      'featuring',
      'from',
      'hindi',
      'punjabi',
      'urdu',
      'tamil',
      'telugu',
      'theme',
    ])

    const film = extractFilmName(originalTitle)
    const filmWords = film ? film.toLowerCase().split(/\s+/) : []
    const coreSet = new Set([...coreWords, ...filmWords])

    const firstCoreIdx = primaryWords.findIndex((pw) =>
      coreWords.some((cw) => cw === pw || levenshtein(cw, pw) <= 1)
    )
    if (firstCoreIdx > 0) {
      const leadingWords = primaryWords
        .slice(0, firstCoreIdx)
        .filter((w) => !IGNORED_TITLE_TOKENS.has(w) && !coreSet.has(w))
      if (leadingWords.length > 0) {
        return {
          pass: false,
          reason: `Title Gate failed: candidate has foreign leading title word "${leadingWords[0]}"`,
        }
      }
    }
  }

  return { pass: true }
}

export function checkArtistGate(
  originalArtist: string,
  candidateTitle: string,
  candidateChannel: string,
  originalTitle = ''
): { pass: boolean; reason?: string } {
  if (isRecognizedLabelOrArtist(candidateChannel, '')) return { pass: true }

  const cleanArt = cleanArtistName(originalArtist).toLowerCase()
  const chLower = (candidateChannel || '').toLowerCase()
  if (cleanArt && cleanArt.length > 2 && (chLower.includes(cleanArt) || cleanArt.includes(chLower))) {
    return { pass: true }
  }

  const targetText = `${candidateTitle} ${candidateChannel}`.toLowerCase()

  // 2. Film name check: if film name present in candidate title AND channel is trusted
  const film = extractFilmName(originalTitle)
  if (film) {
    const filmClean = film.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim()
    if (filmClean && targetText.includes(filmClean) && isRecognizedLabelOrArtist(candidateChannel, '')) {
      return { pass: true }
    }
  }

  // 3. All artists check: split by comma, &, feat., ft., and
  const artistParts = cleanArt
    .split(/[,&/|]|\s+(?:feat\.?|ft\.?|and)\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  for (const part of artistParts) {
    const tokens = part
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1)

    if (
      tokens.some((tok) => {
        const pattern = new RegExp(`(^|[^a-z0-9])${tok}($|[^a-z0-9])`, 'i')
        return pattern.test(targetText)
      })
    ) {
      return { pass: true }
    }
  }

  return {
    pass: false,
    reason: `Artist Gate failed: no artist token found from [${artistParts.join(', ')}] in title/channel`,
  }
}

export function checkVersionGuard(
  originalTitle: string,
  candidateTitle: string
): { pass: boolean; reason?: string } {
  const origLower = originalTitle.toLowerCase()
  const candLower = candidateTitle.toLowerCase()

  for (const word of VERSION_GUARD_WORDS) {
    const escaped = word.replace('-', '\\-')
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i')
    if (pattern.test(candLower)) {
      if (!pattern.test(origLower)) {
        return {
          pass: false,
          reason: `Version Guard failed: Candidate contains "${word}" not in original`,
        }
      }
    }
  }
  return { pass: true }
}

export function checkDurationGate(
  originalDuration: number,
  candidateDuration: number
): { pass: boolean; reason?: string } {
  if (!originalDuration || originalDuration <= 0) return { pass: true }
  if (!candidateDuration || candidateDuration <= 0) return { pass: true }

  const minD = Math.floor(originalDuration * 0.9)
  const maxD = Math.ceil(originalDuration * 1.3)
  if (candidateDuration < minD || candidateDuration > maxD) {
    return {
      pass: false,
      reason: `Duration Gate failed: duration ${candidateDuration}s outside [${minD}s, ${maxD}s]`,
    }
  }
  return { pass: true }
}

export function isChannelMatchingArtist(candidateChannel: string, originalArtist: string): boolean {
  if (!candidateChannel || !originalArtist) return false
  const normChan = candidateChannel.toLowerCase().replace(/[^a-z0-9]/g, '')
  const normArt = originalArtist.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!normChan || !normArt) return false

  // Full name match or with 'vevo' / 'official' affixes
  if (normChan === normArt) return true
  if (normChan === `${normArt}vevo` || normChan === `vevo${normArt}`) return true
  if (normChan === `${normArt}official` || normChan === `official${normArt}`) return true

  // For multi-artist, check each primary artist full name
  const parts = originalArtist
    .split(/[,&/|]|\s+(?:feat\.?|ft\.?|and)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean)
  for (const part of parts) {
    const np = part.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (np && np.length >= 3) {
      if (normChan === np) return true
      if (normChan === `${np}vevo` || normChan === `vevo${np}`) return true
      if (normChan === `${np}official` || normChan === `official${np}`) return true
    }
  }

  return false
}

export function checkTrustGate(
  candidateChannel: string,
  originalArtist: string,
  channelVerified?: boolean
): { pass: boolean; reason?: string } {
  // BUG-021: Tier A requires channel in labels list, channel name matching artist name (normalized, full name), or channelVerified true
  if (isRecognizedLabelOrArtist(candidateChannel, '')) return { pass: true }
  if (isChannelMatchingArtist(candidateChannel, originalArtist)) return { pass: true }
  if (channelVerified) return { pass: true }

  return {
    pass: false,
    reason: `Trust Gate failed: untrusted channel "${candidateChannel}" (not in labels list, does not match artist "${originalArtist}", and not verified)`,
  }
}

export function evaluateCandidate(
  candidate: CandidateItem,
  track: Track,
  cleanTitle: string
): { pass: boolean; score: number; tier?: 'A' | 'B' | 'C'; rejectReason?: string } {
  const baseAudioId =
    track.audioVideoId || track.youtubeVideoId || track.id.replace(/^yt-/, '')
  if (candidate.videoId === baseAudioId) {
    return { pass: false, score: -100, rejectReason: 'Same as original audio/Topic track' }
  }
  if (isTopicChannel(candidate.channel)) {
    return { pass: false, score: -100, rejectReason: 'Channel is - Topic (audio only)' }
  }

  const tg = checkTitleGate(track.title, candidate.title)
  if (!tg.pass) return { pass: false, score: -100, rejectReason: tg.reason }

  const vg = checkVersionGuard(track.title, candidate.title)
  if (!vg.pass) return { pass: false, score: -100, rejectReason: vg.reason }

  const dg = checkDurationGate(track.duration, candidate.duration)
  if (!dg.pass) return { pass: false, score: -100, rejectReason: dg.reason }

  const ag = checkArtistGate(track.artist, candidate.title, candidate.channel, track.title)
  if (!ag.pass) return { pass: false, score: -100, rejectReason: ag.reason }

  const tr = checkTrustGate(candidate.channel, track.artist, candidate.channelVerified)

  let score = 0
  if (OFFICIAL_VIDEO_INDICATOR.test(candidate.title)) {
    score += 30
  } else if (/\bfull\s*video\b/i.test(candidate.title)) {
    score += 25
  } else if (/\bfull\s*song\b/i.test(candidate.title)) {
    score += 20
  } else if (/\bvideo\s*song\b/i.test(candidate.title)) {
    score += 15
  }

  if (isRecognizedLabelOrArtist(candidate.channel, '')) {
    score += 20
  }
  if (candidate.channelVerified) {
    score += 10
  }

  if (track.duration > 0 && candidate.duration > 0) {
    const diffPct = Math.min(1, Math.abs(candidate.duration - track.duration) / track.duration)
    score += Math.round((1 - diffPct) * 20)
  }

  const rel = computeRelevanceScore(
    { title: candidate.title, artist: candidate.channel },
    cleanTitle
  )
  score += Math.min(20, Math.round(rel / 5))

  const chLower = candidate.channel.toLowerCase()
  const isForbiddenBChannel = TIER_B_FORBIDDEN_CHANNELS.some((w) => {
    const pattern = new RegExp(`(^|[^a-z0-9])${w}($|[^a-z0-9])`, 'i')
    return pattern.test(chLower)
  })

  if (tr.pass) {
    if (!isForbiddenBChannel || isRecognizedLabelOrArtist(candidate.channel, '')) {
      return { pass: true, score, tier: 'A' }
    }
  }

  // Tier B requires no forbidden words in channel AND official video indicator
  if (!isForbiddenBChannel && OFFICIAL_VIDEO_INDICATOR.test(candidate.title)) {
    return { pass: true, score, tier: 'B' }
  }

  // Tier C fallback check: lyric video / visualizer when user setting enables it
  const fallbackSetting = useSettingsStore.getState().officialVideoFallback
  if (fallbackSetting === 'allow_lyric_video') {
    const isLyricOrVisualizer = /\b(lyric|lyrics|lyrical|visualizer)\b/i.test(candidate.title)
    const isKaraokeOrCover = /\b(karaoke|instrumental|cover|originally performed)\b/i.test(candidate.title)
    if (isLyricOrVisualizer && !isKaraokeOrCover) {
      return { pass: true, score: score - 10, tier: 'C' }
    }
  }

  return {
    pass: false,
    score: -100,
    rejectReason: isForbiddenBChannel
      ? `Channel name contains forbidden keyword for official video: "${candidate.channel}"`
      : tr.reason || 'Trust Gate failed without official video indicator',
  }
}

export function scoreCandidate(
  candidate: CandidateItem,
  track: Track,
  cleanTitle: string
): { score: number; rejectReason?: string } {
  const evaluated = evaluateCandidate(candidate, track, cleanTitle)
  return { score: evaluated.score, rejectReason: evaluated.rejectReason }
}

// In-memory caches
const memCache = new Map<string, ResolvedOfficialVideo>()
/** cacheKey -> time a "no official video" verdict was stored (expires after NEGATIVE_CACHE_TTL_MS). */
const negativeCache = new Map<string, number>()

/** cacheKey -> the official video rejected only for its length, kept with the "no official video" verdict. */
const cutCache = new Map<string, OfficialVideoCut>()

type StoredCacheValue = ResolvedOfficialVideo | 'none' | { none: number; cut?: OfficialVideoCut | null }
const isNegativeEntry = (v: StoredCacheValue): v is { none: number } =>
  typeof v === 'object' && v !== null && typeof (v as { none?: unknown }).none === 'number'
const isFreshNegative = (storedAt: number) => Date.now() - storedAt < NEGATIVE_CACHE_TTL_MS
const survivingCandidatesMap = new Map<string, ResolvedOfficialVideo[]>()
const enrichmentCache = new Map<string, { channel: string; verified: boolean; duration: number }>()
/** Candidate lists per resolver query (non-empty answers only), so a replay or re-resolve asks no instance. */
export const QUERY_CACHE_TTL_MS = 5 * 60 * 1000
const queryCache = new Map<string, { at: number; items: CandidateItem[] }>()

/**
 * Key for a song's override and candidates: its audio upload. A queue/search track carries it as youtubeVideoId,
 * the playing track (after resolving) as audioVideoId, so both give the same key and a choice made while playing
 * ("Video dekho", "Use audio only") is found on the next play from the queue.
 */
export function getTrackResolverKey(track: Track): string {
  const audioId = track.audioVideoId || (track.resolvedFrom !== 'official' ? track.youtubeVideoId : undefined)
  if (audioId) return `audio:${audioId}`
  if (track.id) return `id:${track.id}`
  return `meta:${cleanTrackTitle(track.title)}::${cleanArtistName(track.artist)}`.toLowerCase()
}

export function getResolverOverride(track: Track): ResolverOverride | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem(OVERRIDES_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, ResolverOverride>
    // Older builds keyed a track without audioVideoId by its id.
    return parsed[getTrackResolverKey(track)] || (track.id ? parsed[`id:${track.id}`] : undefined) || null
  } catch {
    return null
  }
}

export function setResolverOverride(track: Track, override: ResolverOverride | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const raw = window.localStorage.getItem(OVERRIDES_STORAGE_KEY)
    const parsed: Record<string, ResolverOverride> = raw ? JSON.parse(raw) : {}
    const key = getTrackResolverKey(track)
    if (track.id) delete parsed[`id:${track.id}`] // the older key, so it cannot shadow this choice
    if (override) {
      parsed[key] = override
    } else {
      delete parsed[key]
    }
    window.localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(parsed))
  } catch {
    // Ignore storage write errors
  }
}

/** Cached resolution: a video, null ("no official video", fresh), or undefined (resolve again). */
function getCacheEntry(key: string): ResolvedOfficialVideo | null | undefined {
  const cached = memCache.get(key)
  if (cached) return cached
  const negativeAt = negativeCache.get(key)
  if (negativeAt !== undefined && isFreshNegative(negativeAt)) return null
  if (typeof window === 'undefined' || !window.localStorage) return undefined
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY)
    if (!raw) return undefined
    const val = (JSON.parse(raw) as Record<string, StoredCacheValue>)[key]
    // Legacy 'none' has no timestamp (written even on network failure, under older gates): resolve again.
    if (!val || val === 'none') return undefined
    if (isNegativeEntry(val)) {
      // No `cut` field: stored before "Video dekho" existed, so a film cut may have been dropped. Resolve again.
      if (!isFreshNegative(val.none) || !('cut' in val)) return undefined
      negativeCache.set(key, val.none)
      if (val.cut) cutCache.set(key, val.cut)
      return null
    }
    memCache.set(key, val)
    return val
  } catch {
    // Ignore storage parse errors
  }
  return undefined
}

function writeStoredCache(update: (parsed: Record<string, StoredCacheValue>) => void): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY)
    const parsed: Record<string, StoredCacheValue> = raw ? JSON.parse(raw) : {}
    update(parsed)
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(parsed))
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Stores a resolution; null means "no official video" and is retried after NEGATIVE_CACHE_TTL_MS. With null, `cut`
 * is an official video rejected only for its length, offered by the chip's "Video dekho".
 */
export function setCacheEntry(key: string, value: ResolvedOfficialVideo | null, cut?: OfficialVideoCut): void {
  cutCache.delete(key)
  if (value) {
    memCache.set(key, value)
    negativeCache.delete(key)
  } else {
    memCache.delete(key)
    negativeCache.set(key, Date.now())
    if (cut) cutCache.set(key, cut)
  }
  const stored: StoredCacheValue = value ? value : { none: Date.now(), cut: cut ?? null }
  writeStoredCache((parsed) => {
    parsed[key] = stored
  })
}

/** Forgets a resolution so the next play resolves again. */
export function deleteCacheEntry(key: string): void {
  memCache.delete(key)
  negativeCache.delete(key)
  cutCache.delete(key)
  writeStoredCache((parsed) => {
    delete parsed[key]
  })
}

export function clearResolverCache(): void {
  memCache.clear()
  negativeCache.clear()
  cutCache.clear()
  survivingCandidatesMap.clear()
  enrichmentCache.clear()
  queryCache.clear()
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(CACHE_STORAGE_KEY)
    window.localStorage.removeItem(OVERRIDES_STORAGE_KEY)
  }
}

/** The official video rejected only for its length, for a track whose verdict is "no official video" (else null). */
export function getOfficialVideoCut(track: Track): OfficialVideoCut | null {
  const key = track.id || track.youtubeVideoId || ''
  if (!key || getCacheEntry(key) !== null) return null
  return cutCache.get(key) ?? null
}

export async function enrichCandidateChannel(
  candidate: CandidateItem,
  signal: AbortSignal
): Promise<CandidateItem> {
  if (candidate.channel && candidate.channel.trim() !== '') {
    return candidate
  }

  const cached = enrichmentCache.get(candidate.videoId)
  if (cached) {
    return {
      ...candidate,
      channel: cached.channel,
      channelVerified: cached.verified,
      duration: candidate.duration > 0 ? candidate.duration : cached.duration,
    }
  }

  const instances = getEligibleInstances(getSearchInstances())
  const askInstance = async (inst: (typeof instances)[number], waveSignal: AbortSignal) => {
    const endpoint =
      inst.type === 'piped'
        ? `${inst.url.replace(/\/$/, '')}/streams/${candidate.videoId}`
        : `${inst.url.replace(/\/$/, '')}/api/v1/videos/${candidate.videoId}?fields=author,authorVerified,lengthSeconds`

    const res = await fetch(proxifyUrl(endpoint), {
      signal: waveSignal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const rawAuthor = String(
      (inst.type === 'piped' ? data.uploader : data.author) || ''
    ).trim()
    const channel = isDateString(rawAuthor) ? '' : rawAuthor
    const verified = Boolean(
      inst.type === 'piped' ? data.uploaderVerified : data.authorVerified
    )
    const duration =
      typeof data.duration === 'number'
        ? data.duration
        : typeof data.lengthSeconds === 'number'
          ? data.lengthSeconds
          : 0

    if (!channel && duration <= 0) throw new Error('No data')
    return { channel, verified, duration }
  }

  try {
    const { value: enriched } = await raceInstancesInWaves(instances, askInstance, { signal, recordHealth: false })
    enrichmentCache.set(candidate.videoId, enriched)
    return {
      ...candidate,
      channel: enriched.channel,
      channelVerified: enriched.verified,
      duration: candidate.duration > 0 ? candidate.duration : enriched.duration,
    }
  } catch {
    return candidate
  }
}

async function fetchCandidatesForQuery(
  query: string,
  signal: AbortSignal
): Promise<CandidateItem[]> {
  const cached = queryCache.get(query)
  if (cached && Date.now() - cached.at < QUERY_CACHE_TTL_MS) return cached.items
  if (cached) queryCache.delete(query)

  const instances = getEligibleInstances(getSearchInstances())
  const askInstance = async (inst: (typeof instances)[number], waveSignal: AbortSignal) => {
    const endpoint =
      inst.type === 'piped'
        ? `${inst.url.replace(/\/$/, '')}/search?q=${encodeURIComponent(query)}&filter=all`
        : `${inst.url.replace(/\/$/, '')}/api/v1/search?q=${encodeURIComponent(query)}&type=video`

    const res = await fetch(proxifyUrl(endpoint), {
      signal: waveSignal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const items: Array<Record<string, unknown>> = Array.isArray(data)
      ? data
      : Array.isArray((data as { items?: unknown[] })?.items)
        ? (data as { items: Array<Record<string, unknown>> }).items
        : []

    const candidates = items
      .map((item): CandidateItem | null => {
        const id =
          inst.type === 'piped'
            ? typeof item.url === 'string'
              ? item.url.replace(/^\/watch\?v=/, '')
              : ''
            : String(item.videoId || '')
        const title = String(item.title || '')
        const rawAuthor = String(
          (inst.type === 'piped' ? item.uploaderName : item.author) || ''
        ).trim()
        const channel = isDateString(rawAuthor) ? '' : rawAuthor
        const channelVerified = Boolean(
          inst.type === 'piped' ? item.uploaderVerified : item.authorVerified
        )
        const duration =
          typeof item.duration === 'number'
            ? item.duration
            : typeof item.lengthSeconds === 'number'
              ? item.lengthSeconds
              : 0
        if (!isValidVideoId(id)) return null
        return { videoId: id, title, channel, duration, channelVerified }
      })
      .filter((c): c is CandidateItem => c !== null)
    // An empty answer is not a valid one: the next instance gets a chance (health counts it as a failure).
    if (candidates.length === 0) throw new Error(`Empty from ${inst.url}`)
    return candidates
  }

  try {
    const { value } = await raceInstancesInWaves(instances, askInstance, { signal })
    queryCache.set(query, { at: Date.now(), items: value })
    return value
  } catch {
    return []
  }
}

interface CandidateVerdicts {
  tierACandidates: ResolvedOfficialVideo[]
  tierBCandidates: ResolvedOfficialVideo[]
  rejected: Array<{ title: string; channel: string; reason: string }>
  cut: (OfficialVideoCut & { trusted: boolean }) | null
}

/** Runs every gate on the candidates: Tier A / Tier B (best first), rejections, and the best length-only cut. */
function evaluateCandidates(track: Track, candidates: CandidateItem[], cleanTitle: string): CandidateVerdicts {
  const tierACandidates: ResolvedOfficialVideo[] = []
  const tierBCandidates: ResolvedOfficialVideo[] = []
  const rejected: Array<{ title: string; channel: string; reason: string }> = []
  let cut: (OfficialVideoCut & { trusted: boolean }) | null = null

  for (const c of candidates) {
    const baseAudioId =
      track.audioVideoId || track.youtubeVideoId || track.id.replace(/^yt-/, '')
    if (c.videoId === baseAudioId) {
      rejected.push({ title: c.title, channel: c.channel, reason: 'Same as original audio/Topic track' })
      continue
    }
    if (isTopicChannel(c.channel)) {
      rejected.push({ title: c.title, channel: c.channel, reason: 'Channel is - Topic (audio only)' })
      continue
    }

    const tg = checkTitleGate(track.title, c.title)
    if (!tg.pass) {
      rejected.push({ title: c.title, channel: c.channel, reason: tg.reason! })
      continue
    }

    const vg = checkVersionGuard(track.title, c.title)
    if (!vg.pass) {
      rejected.push({ title: c.title, channel: c.channel, reason: vg.reason! })
      continue
    }

    const dg = checkDurationGate(track.duration, c.duration)
    if (!dg.pass) {
      rejected.push({ title: c.title, channel: c.channel, reason: dg.reason! })
      // Remember the best official video that only its length kept out (trusted channel first, then closest).
      const official =
        checkArtistGate(track.artist, c.title, c.channel, track.title).pass &&
        (checkTrustGate(c.channel, track.artist, c.channelVerified).pass || OFFICIAL_VIDEO_INDICATOR.test(c.title))
      if (official) {
        const trusted = checkTrustGate(c.channel, track.artist, c.channelVerified).pass
        const closer = !cut || Math.abs(c.duration - track.duration) < Math.abs(cut.duration - track.duration)
        if (!cut || (trusted && !cut.trusted) || (trusted === cut.trusted && closer)) {
          cut = { videoId: c.videoId, title: c.title, channel: c.channel, duration: c.duration, trusted }
        }
      }
      continue
    }

    const ag = checkArtistGate(track.artist, c.title, c.channel, track.title)
    if (!ag.pass) {
      rejected.push({ title: c.title, channel: c.channel, reason: ag.reason! })
      continue
    }

    const tr = checkTrustGate(c.channel, track.artist, c.channelVerified)

    let score = 0
    if (OFFICIAL_VIDEO_INDICATOR.test(c.title)) {
      score += 30
    } else if (/\bfull\s*video\b/i.test(c.title)) {
      score += 25
    } else if (/\bfull\s*song\b/i.test(c.title)) {
      score += 20
    } else if (/\bvideo\s*song\b/i.test(c.title)) {
      score += 15
    }

    if (isRecognizedLabelOrArtist(c.channel, '')) {
      score += 20
    }
    if (c.channelVerified) {
      score += 10
    }

    if (track.duration > 0 && c.duration > 0) {
      const diffPct = Math.min(1, Math.abs(c.duration - track.duration) / track.duration)
      score += Math.round((1 - diffPct) * 20)
    }

    const rel = computeRelevanceScore(
      { title: c.title, artist: c.channel },
      cleanTitle
    )
    score += Math.min(20, Math.round(rel / 5))

    if (tr.pass) {
      tierACandidates.push({
        videoId: c.videoId,
        title: c.title,
        channel: c.channel,
        duration: c.duration,
        score,
        tier: 'A',
        channelVerified: c.channelVerified,
      })
    } else if (OFFICIAL_VIDEO_INDICATOR.test(c.title)) {
      tierBCandidates.push({
        videoId: c.videoId,
        title: c.title,
        channel: c.channel,
        duration: c.duration,
        score,
        tier: 'B',
        channelVerified: c.channelVerified,
      })
    } else {
      rejected.push({
        title: c.title,
        channel: c.channel,
        reason: tr.reason || 'Trust Gate failed without official video indicator',
      })
    }
  }

  tierACandidates.sort((a, b) => b.score - a.score)
  tierBCandidates.sort((a, b) => b.score - a.score)

  return { tierACandidates, tierBCandidates, rejected, cut }
}

export async function resolveOfficialVideo(
  track: Track,
  timeoutMs = 3000
): Promise<ResolvedOfficialVideo | null> {
  const override = getResolverOverride(track)
  if (override) {
    if (override.mode === 'audio') return null
    if (override.mode === 'video') {
      return {
        videoId: override.videoId,
        title: override.title || track.title,
        channel: override.channel || '',
        duration: track.duration,
        score: 100,
        tier: override.tier || 'A',
      }
    }
  }

  const cacheKey = track.id || track.youtubeVideoId || ''
  if (!cacheKey) return null

  const cached = getCacheEntry(cacheKey)
  if (cached !== undefined) return cached

  if (!isOnline()) return null

  const cleanTitle = cleanTrackTitle(track.title)
  const cleanArtist = cleanArtistName(track.artist)
  const film = extractFilmName(track.title)

  const query1 = `${cleanTitle} ${cleanArtist} official video`.trim()
  const query2 = `${cleanTitle} ${cleanArtist} full video song`.trim()
  const query3 = film ? `${cleanTitle} ${film} full video song`.trim() : null

  // One budget for the whole lookup (as before): the queries share it, so a dead network still gives up at timeoutMs.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    // One query at a time (each a wave of proxy calls): stop as soon as a candidate passes every gate. A film cut
    // (length-only reject) is not a pass, so Ruaan still asks every query and keeps the closest trusted cut.
    const merged = new Map<string, CandidateItem>()
    const enriched = new Set<string>()
    let candidates: CandidateItem[] = []
    let verdicts: CandidateVerdicts | null = null
    for (const query of [query1, query2, query3]) {
      if (!query || controller.signal.aborted) continue
      const found = await fetchCandidatesForQuery(query, controller.signal)
      for (const c of found) {
        if (!merged.has(c.videoId)) merged.set(c.videoId, c)
      }
      candidates = Array.from(merged.values()).slice(0, 25)
      if (candidates.length === 0) continue

      // Channel enrichment for candidates with a missing/date-stripped channel (at most 4 per lookup)
      const needsEnrichment = candidates
        .filter(
          (c) =>
            !enriched.has(c.videoId) &&
            (!c.channel || c.channel.trim() === '') &&
            checkTitleGate(track.title, c.title).pass &&
            checkVersionGuard(track.title, c.title).pass
        )
        .slice(0, Math.max(0, 4 - enriched.size))
      if (needsEnrichment.length > 0) {
        needsEnrichment.forEach((c) => enriched.add(c.videoId))
        const enrichCtrl = new AbortController()
        const enrichTimer = setTimeout(() => enrichCtrl.abort(), 1500)
        try {
          const enrichedList = await Promise.all(
            needsEnrichment.map((c) => enrichCandidateChannel(c, enrichCtrl.signal))
          )
          const enrichMap = new Map(enrichedList.map((e) => [e.videoId, e]))
          for (const e of enrichedList) merged.set(e.videoId, e)
          candidates = candidates.map((c) => enrichMap.get(c.videoId) || c)
        } catch {
          // enrichment is best effort
        } finally {
          clearTimeout(enrichTimer)
        }
      }

      verdicts = evaluateCandidates(track, candidates, cleanTitle)
      if (verdicts.tierACandidates.length > 0 || verdicts.tierBCandidates.length > 0) break
    }
    // No search results at all means every instance failed or timed out, not "no official video": do not cache.
    if (!verdicts) return null

    const { tierACandidates, tierBCandidates, rejected, cut } = verdicts
    const allPassing = [...tierACandidates, ...tierBCandidates]
    survivingCandidatesMap.set(getTrackResolverKey(track), allPassing)

    if (tierACandidates.length > 0 && tierACandidates[0]) {
      const chosen = {
        ...tierACandidates[0],
        rejectedCandidates: rejected.slice(0, 5),
      }
      setCacheEntry(cacheKey, chosen)
      return chosen
    }

    if (tierBCandidates.length > 0 && tierBCandidates[0]) {
      const chosen = {
        ...tierBCandidates[0],
        rejectedCandidates: rejected.slice(0, 5),
      }
      setCacheEntry(cacheKey, chosen)
      return chosen
    }

    const chosenCut = cut as (OfficialVideoCut & { trusted: boolean }) | null
    setCacheEntry(
      cacheKey,
      null,
      chosenCut
        ? { videoId: chosenCut.videoId, title: chosenCut.title, channel: chosenCut.channel, duration: chosenCut.duration }
        : undefined
    )
    return null
  } catch {
    // A failed lookup is not a verdict: the next play tries again.
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function tryNextCandidate(
  track: Track
): Promise<ResolvedOfficialVideo | null> {
  const key = getTrackResolverKey(track)
  let list = survivingCandidatesMap.get(key) || []
  if (list.length === 0) {
    await resolveOfficialVideo(track)
    list = survivingCandidatesMap.get(key) || []
  }
  if (list.length === 0) return null

  const currentVideoId = track.youtubeVideoId
  const currentIndex = list.findIndex((c) => c.videoId === currentVideoId)
  const nextIndex = (currentIndex + 1) % list.length
  const nextCandidate = list[nextIndex]

  if (nextCandidate) {
    setResolverOverride(track, {
      mode: 'video',
      videoId: nextCandidate.videoId,
      title: nextCandidate.title,
      channel: nextCandidate.channel,
      tier: nextCandidate.tier,
    })
    return nextCandidate
  }
  return null
}

export function setOverrideAudioOnly(track: Track): void {
  setResolverOverride(track, { mode: 'audio' })
}

export function resetOverrideToAuto(track: Track): void {
  setResolverOverride(track, null)
  const key = track.id || track.youtubeVideoId || ''
  // Forget the cached choice so "auto" resolves again (a null entry would mean "no video" and force audio).
  if (key) deleteCacheEntry(key)
}

export function prefetchOfficialVideo(track: Track): void {
  if (!track || track.sourceType !== 'youtube') return
  const cacheKey = track.id || track.youtubeVideoId || ''
  if (!cacheKey || getCacheEntry(cacheKey) !== undefined) return
  void resolveOfficialVideo(track).catch(() => {})
}
