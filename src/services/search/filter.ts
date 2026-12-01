import type { SearchResult, SearchMode } from './types'
import { getTrackArtwork } from '../../utils/trackArtwork'

const STRICT_NOISE_PATTERN =
  /\b(reaction|reacting|podcast|vlog|shorts?|interview|gameplay|walkthrough|unboxing|teaser|trailer|review|ep\.?\s*\d+)\b/i
const RELAXED_NOISE_PATTERN = /\b(podcast|shorts?)\b/i

export interface RawTrackCandidate {
  videoId?: string | null
  title?: string | null
  author?: string | null
  duration?: number | null
  thumbnail?: string | null
  channelVerified?: boolean
}

export function isDateString(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false
  const s = val.trim()
  if (!s) return false
  if (/^\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(\s+\d{2,4})?$/i.test(s)) return true
  if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(,?\s+\d{2,4})?$/i.test(s)) return true
  if (/^\d+\s+(years?|months?|weeks?|days?|hours?|minutes?|seconds?)\s+ago$/i.test(s)) return true
  if (/^(today|yesterday|streamed\s+\d+.*)$/i.test(s)) return true
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return true
  return false
}

export function isValidVideoId(id?: string | null): id is string {
  if (!id || typeof id !== 'string') return false
  return /^[a-zA-Z0-9_-]{11}$/.test(id.trim())
}

export function isTopicChannel(author?: string | null): boolean {
  if (!author) return false
  return /- topic$/i.test(author.trim())
}

export function isStrictMusicCandidate(
  candidate: RawTrackCandidate,
  mode: SearchMode = 'videos'
): boolean {
  if (!isValidVideoId(candidate.videoId)) return false
  if (mode === 'videos' && isTopicChannel(candidate.author)) return false

  const duration = candidate.duration
  if (typeof duration === 'number' && duration > 0) {
    if (duration < 75 || duration > 540) return false
  }

  const title = (candidate.title || '').trim()
  const author = (candidate.author || '').trim()
  if (STRICT_NOISE_PATTERN.test(title) || STRICT_NOISE_PATTERN.test(author)) return false
  return true
}

export function isRelaxedMusicCandidate(
  candidate: RawTrackCandidate,
  mode: SearchMode = 'videos'
): boolean {
  if (!isValidVideoId(candidate.videoId)) return false
  if (mode === 'videos' && isTopicChannel(candidate.author)) return false

  const title = (candidate.title || '').trim()
  const author = (candidate.author || '').trim()
  if (RELAXED_NOISE_PATTERN.test(title) || RELAXED_NOISE_PATTERN.test(author)) return false
  return true
}

export function isMusicCandidate(candidate: RawTrackCandidate): boolean {
  return isStrictMusicCandidate(candidate)
}

export function toSearchResult(raw: RawTrackCandidate): SearchResult {
  const videoId = raw.videoId!.trim()
  const title = (raw.title || '').trim() || 'Untitled Track'
  const rawAuthor = isDateString(raw.author) ? '' : (raw.author || '').trim()
  const artist = rawAuthor.replace(/\s*-\s*Topic$/i, '').trim() || 'Unknown Artist'
  const duration = typeof raw.duration === 'number' && raw.duration > 0 ? raw.duration : 0
  const fallbackThumbnail = getTrackArtwork({ youtubeVideoId: videoId }, 'hq')
  const thumbnailUrl = raw.thumbnail?.trim() || fallbackThumbnail || ''

  return {
    id: `yt-${videoId}`,
    title,
    artist,
    duration,
    sourceType: 'youtube',
    youtubeVideoId: videoId,
    audioVideoId: videoId,
    resolvedFrom: 'audio',
    thumbnailUrl,
    createdAt: Date.now(),
    channelVerified: raw.channelVerified,
  }
}

export function filterAndDedupeResults(
  candidates: RawTrackCandidate[],
  mode: SearchMode = 'songs'
): SearchResult[] {
  // 1. Strict
  const strictSeen = new Set<string>()
  const strictResults: SearchResult[] = []
  for (const raw of candidates) {
    if (isStrictMusicCandidate(raw, mode)) {
      const vid = raw.videoId!.trim()
      if (!strictSeen.has(vid)) {
        strictSeen.add(vid)
        strictResults.push(toSearchResult(raw))
      }
    }
  }
  if (strictResults.length >= 5) return strictResults

  // 2. Relaxed
  const relaxedSeen = new Set<string>()
  const relaxedResults: SearchResult[] = []
  for (const raw of candidates) {
    if (isRelaxedMusicCandidate(raw, mode)) {
      const vid = raw.videoId!.trim()
      if (!relaxedSeen.has(vid)) {
        relaxedSeen.add(vid)
        relaxedResults.push(toSearchResult(raw))
      }
    }
  }
  if (relaxedResults.length > 0) return relaxedResults

  // 3. Fallback top 10
  const fallbackSeen = new Set<string>()
  const fallbackResults: SearchResult[] = []
  for (const raw of candidates) {
    if (isValidVideoId(raw.videoId)) {
      if (mode === 'videos' && isTopicChannel(raw.author)) continue
      const vid = raw.videoId!.trim()
      if (!fallbackSeen.has(vid)) {
        fallbackSeen.add(vid)
        fallbackResults.push(toSearchResult(raw))
        if (fallbackResults.length >= 10) break
      }
    }
  }
  return fallbackResults
}
