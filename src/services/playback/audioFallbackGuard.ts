import type { SearchResult } from '../search/types'
import { cleanTrackTitle, cleanArtistName, levenshtein } from './cleanUtils'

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
  originalArtist: string,
  candidate: SearchResult,
  originalDuration = 0
): { pass: boolean; reason?: string } {
  const origLower = originalTitle.toLowerCase()
  const candTitleLower = (candidate.title || '').toLowerCase()
  const candChannelLower = (candidate.artist || '').toLowerCase()
  const targetText = `${candTitleLower} ${candChannelLower}`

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

  // 3. Title Gate: Every core word of originalTitle must be in candidate title
  const cleanTitle = cleanTrackTitle(originalTitle)
  const coreWords = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0)

  if (coreWords.length > 0) {
    const candWords = candTitleLower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 0)

    for (const word of coreWords) {
      const matched = candWords.some((cw) => {
        if (cw === word) return true
        if (word.length <= 2) return false
        if (Math.abs(cw.length - word.length) > 1) return false
        return levenshtein(word, cw) <= 1
      })
      if (!matched) {
        return {
          pass: false,
          reason: `Title gate: missing core word "${word}" in candidate title`,
        }
      }
    }
  }

  // 4. Artist Gate: At least one artist token from originalArtist must be in candidate title or channel
  if (originalArtist && originalArtist.trim()) {
    const cleanArt = cleanArtistName(originalArtist)
    const artistParts = cleanArt
      .split(/[,&/|]|\s+(?:feat\.?|ft\.?|and)\s+/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    let artistMatched = false

    // (a) Topic channel matching: e.g. "AUR - Topic", "Arijit Singh - Topic", "Aditya Rikhari - Topic"
    const isTopic = candChannelLower.endsWith('- topic') || candChannelLower.endsWith('topic')
    if (isTopic) {
      const topicName = candChannelLower.replace(/\s*-\s*topic$/i, '').replace(/\s*topic$/i, '').trim()
      if (
        artistParts.some((p) => {
          const pLower = p.toLowerCase()
          return topicName === pLower || topicName.includes(pLower) || pLower.includes(topicName)
        })
      ) {
        artistMatched = true
      }
    }

    if (!artistMatched) {
      for (const part of artistParts) {
        const tokens = part
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 1)

        const partMatches =
          tokens.length > 0 &&
          tokens.some((tok) => {
            const pattern = new RegExp(`(^|[^a-z0-9])${tok}($|[^a-z0-9])`, 'i')
            return pattern.test(targetText)
          })

        if (partMatches) {
          artistMatched = true
          break
        }
      }
    }

    if (!artistMatched) {
      return {
        pass: false,
        reason: `Artist gate: no artist token found from [${artistParts.join(', ')}] in title/channel`,
      }
    }
  }

  // 5. Duration Gate
  if (originalDuration > 0 && candidate.duration > 0) {
    const minD = Math.floor(originalDuration * 0.7)
    const maxD = Math.ceil(originalDuration * 1.4)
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
