import type { SearchResult } from '../search/types'

export const FORBIDDEN_AUDIO_VERSIONS = [
  'karaoke',
  'instrumental',
  'cover',
  'remix',
  'slowed',
  'reverb',
  '8d',
  'lofi',
  'originally performed',
  'tribute',
  'backing',
]

export const FORBIDDEN_AUDIO_CHANNELS = [
  'karaoke',
  'backing',
  'cover',
  'lyrics',
  'fan',
  'status',
  'edits',
  'mix',
  'tribute',
]

export function checkAudioFallbackGuards(
  originalTitle: string,
  _originalArtist: string,
  candidate: SearchResult,
  originalDuration = 0
): { pass: boolean; reason?: string } {
  const origLower = originalTitle.toLowerCase()
  const candTitleLower = candidate.title.toLowerCase()
  const candChannelLower = (candidate.artist || '').toLowerCase()

  // 1. Version Guard on Candidate Title
  for (const word of FORBIDDEN_AUDIO_VERSIONS) {
    const escaped = word.replace('-', '\\-')
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i')
    if (pattern.test(candTitleLower) && !pattern.test(origLower)) {
      return { pass: false, reason: `Version guard: candidate title contains forbidden word "${word}"` }
    }
  }

  // 2. Channel Name Guard
  for (const word of FORBIDDEN_AUDIO_CHANNELS) {
    const escaped = word.replace('-', '\\-')
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i')
    if (pattern.test(candChannelLower)) {
      return { pass: false, reason: `Channel guard: channel contains forbidden word "${word}"` }
    }
  }

  // 3. Duration Gate
  if (originalDuration > 0 && candidate.duration > 0) {
    const minD = Math.floor(originalDuration * 0.75)
    const maxD = Math.ceil(originalDuration * 1.35)
    if (candidate.duration < minD || candidate.duration > maxD) {
      return {
        pass: false,
        reason: `Duration gate: duration ${candidate.duration}s outside [${minD}s, ${maxD}s]`,
      }
    }
  }

  return { pass: true }
}

export function pickBestAudioFallback(
  originalTitle: string,
  originalArtist: string,
  candidates: SearchResult[],
  originalDuration = 0
): SearchResult | null {
  for (const cand of candidates) {
    const check = checkAudioFallbackGuards(originalTitle, originalArtist, cand, originalDuration)
    if (check.pass) {
      return cand
    }
  }
  return null
}

