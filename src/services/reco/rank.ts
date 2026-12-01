/**
 * Stages 2-4 of the Radio, run on the device:
 *   filter  → no repeats, no compilations / lessons / live streams, no third song in a row by one artist
 *   score   → w1·P(stream) − w2·P(skip) + w3·P(save), estimated from this user's own plays per artist
 *   re-rank → MMR (λ = 0.7): 70% "fits your taste", 30% "not like the songs already picked"
 * No neural network: one person's plays are far too few to train one.
 */
import type { Track } from '../../types'
import { artistKey, isLabelChannel, titleKey, titleTokens } from './artistKey'
import type { ArtistStats } from './listenSignals'
import { daypartBias, type Daypart } from './daypart'

export type CandidateSource = 'related' | 'artist' | 'history'

export interface Candidate {
  track: Track
  source: CandidateSource
  /** Position in its source list (0 = first). */
  rank: number
}

export interface RankContext {
  /** Track ids that must not come back (queue, recently heard, skipped twice). */
  excludeIds: Set<string>
  /** Title keys of the same songs (another upload of a song in the queue is still a repeat). */
  excludeTitleKeys: Set<string>
  /** Artist keys of the last played songs, oldest first. */
  recentArtistKeys: string[]
  stats: Map<string, ArtistStats>
  likedArtistCounts: Map<string, number>
  daypart: Daypart
}

export const WEIGHTS = { stream: 1, skip: 2.5, save: 0.8 }
const SOURCE_PRIOR: Record<CandidateSource, number> = { related: 0.6, artist: 0.4, history: 0.3 }
const COMPILATION =
  /\b(jukebox|non-?stop|mashup|best of|top \d+|\d+\s*songs|playlist|full album|back to back|collection|\d+\s*hours?|mix|setlist)\b/i
/** YouTube's related list also has lessons, documentaries and streams; search's own noise filter has already run. */
const NOT_A_SONG =
  /\b(lesson|tutorial|explained|documentary|behind the scenes|making of|full concert|live\s*stream|24\s*\/\s*7|karaoke|originally performed|in the style of)\b|\blearn\b.*\b(through|with)\b/i
const MIN_SECONDS = 75
const MAX_SECONDS = 540

function idsOf(track: Track): string[] {
  const vid = track.youtubeVideoId
  return vid ? [track.id, `yt-${vid}`, vid] : [track.id]
}

export function filterCandidates(candidates: Candidate[], ctx: RankContext): Candidate[] {
  const seenIds = new Set<string>()
  const seenTitles = new Set<string>()
  // Artist cooldown: after two songs in a row by one artist, a third one waits.
  const [prev, last] = ctx.recentArtistKeys.slice(-2)
  const streakKey = prev && prev === last ? last : null
  const out: Candidate[] = []
  for (const c of candidates) {
    const { track } = c
    const ids = idsOf(track)
    if (ids.some((id) => ctx.excludeIds.has(id) || seenIds.has(id))) continue
    if (COMPILATION.test(track.title) || NOT_A_SONG.test(track.title)) continue
    // No length from YouTube usually means a live stream; songs from history may just lack it.
    if (track.duration <= 0 ? c.source !== 'history' : track.duration < MIN_SECONDS || track.duration > MAX_SECONDS) continue
    const tKey = titleKey(track.title)
    if (tKey && (ctx.excludeTitleKeys.has(tKey) || seenTitles.has(tKey))) continue
    if (streakKey && !isLabelChannel(track.artist) && artistKey(track.artist) === streakKey) continue
    ids.forEach((id) => seenIds.add(id))
    if (tKey) seenTitles.add(tKey)
    out.push(c)
  }
  return out
}

export function scoreCandidate(c: Candidate, ctx: RankContext): number {
  const label = isLabelChannel(c.track.artist)
  const key = artistKey(c.track.artist)
  const s = label ? undefined : ctx.stats.get(key)
  const n = s ? s.streams + s.partials + s.skips : 0
  const pStream = ((s?.streams ?? 0) + 1) / (n + 2)
  const pSkip = ((s?.skips ?? 0) + 0.5) / (n + 2)
  const liked = label ? 0 : ctx.likedArtistCounts.get(key) ?? 0
  const pSave = liked / (liked + 2)
  const prior = SOURCE_PRIOR[c.source] / (1 + c.rank * 0.15)
  const recentPenalty = !label && ctx.recentArtistKeys.includes(key) ? 0.2 : 0
  return (
    WEIGHTS.stream * pStream - WEIGHTS.skip * pSkip + WEIGHTS.save * pSave + prior +
    daypartBias(c.track.title, ctx.daypart) - recentPenalty
  )
}

function similarity(a: Track, b: Track): number {
  const sameArtist = !isLabelChannel(a.artist) && artistKey(a.artist) === artistKey(b.artist)
  const ta = titleTokens(a.title)
  const tb = titleTokens(b.title)
  const inter = [...ta].filter((t) => tb.has(t)).length
  const union = new Set([...ta, ...tb]).size
  return (sameArtist ? 0.6 : 0) + 0.4 * (union > 0 ? inter / union : 0)
}

/** Maximal Marginal Relevance: picks `count` tracks, trading relevance against likeness to the ones already picked. */
export function mmrSelect(scored: Array<{ track: Track; score: number }>, count: number, lambda = 0.7): Track[] {
  if (scored.length === 0) return []
  const min = Math.min(...scored.map((s) => s.score))
  const max = Math.max(...scored.map((s) => s.score))
  const pool = scored.map((s) => ({ track: s.track, rel: max > min ? (s.score - min) / (max - min) : 1 }))
  const picked: Track[] = []
  while (picked.length < count && pool.length > 0) {
    let bestIdx = 0
    let bestVal = -Infinity
    pool.forEach((p, i) => {
      const maxSim = picked.length ? Math.max(...picked.map((t) => similarity(p.track, t))) : 0
      const val = lambda * p.rel - (1 - lambda) * maxSim
      if (val > bestVal) {
        bestVal = val
        bestIdx = i
      }
    })
    picked.push(pool.splice(bestIdx, 1)[0]!.track)
  }
  return picked
}

export function rankCandidates(candidates: Candidate[], ctx: RankContext, count: number): Track[] {
  const kept = filterCandidates(candidates, ctx)
  return mmrSelect(kept.map((c) => ({ track: c.track, score: scoreCandidate(c, ctx) })), count)
}
