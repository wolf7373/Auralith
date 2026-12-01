/**
 * Stages 2-4 of the Radio, run on the device:
 *   filter  → no repeats (any upload of a song already heard or queued), no compilations / lessons / live streams
 *   score   → w1·P(stream) − w2·P(skip) + w3·P(save), estimated from this user's own plays per artist
 *   re-rank → MMR (λ = 0.7): 70% "fits your taste", 30% "not like the songs already picked"; no third song in a row by one artist
 * No neural network: one person's plays are far too few to train one.
 */
import type { Track } from '../../types'
import { artistKey, isLabelChannel, titleKeys, titleTokens, trackIdForms } from './artistKey'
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
  /** Track id forms (see trackIdForms) that must not come back: queue, recently heard, skipped twice. */
  excludeIds: Set<string>
  /** Title keys of the same songs (another upload of a song in the queue is still a repeat). */
  excludeTitleKeys: Set<string>
  /** streakKeyOf() for the songs right before the new ones (heard, current, still queued), oldest first. */
  recentArtistKeys: string[]
  stats: Map<string, ArtistStats>
  likedArtistCounts: Map<string, number>
  /** artistKey()s of singers this user knows (queue, history, stats, likes): "<singer> - <song>" re-uploads. */
  knownArtistKeys?: ReadonlySet<string>
  /** The songs behind excludeTitleKeys, keyed again with the singers a new batch adds (its channels). */
  knownSongs?: ReadonlyArray<{ title: string; artist: string }>
  daypart: Daypart
}

export const WEIGHTS = { stream: 1, skip: 2.5, save: 0.8 }
const SOURCE_PRIOR: Record<CandidateSource, number> = { related: 0.6, artist: 0.4, history: 0.3 }
/**
 * Long compilations are already dropped by length, so only words that are not also song titles are listed here
 * ("Best Of You", "Back To Back", "Nonstop", "Jukebox Hero" are songs). "Little Mix" is a band.
 */
const COMPILATION = /\b(mashup|top \d+|\d+\s*songs|playlist|full album|setlist)\b|(?<!little )\bmix\b/i
/** YouTube's related list also has lessons, documentaries and streams; search's own noise filter has already run. */
const NOT_A_SONG =
  /\b(lessons?|tutorials?|how to play|chords|explained|documentary|behind the scenes|making of|full concert|live\s*stream|24\s*\/\s*7|karaoke|originally performed|in the style of)\b|\blearn\b.*\b(through|with)\b/i
const MIN_SECONDS = 75
const MAX_SECONDS = 540

/** Artist key for the "no third song in a row" rule; a label channel (T-Series, …) is not one artist, so ''. */
export function streakKeyOf(artist: string): string {
  return isLabelChannel(artist) ? '' : artistKey(artist)
}

export function filterCandidates(candidates: Candidate[], ctx: RankContext): Candidate[] {
  // Singers this user knows and the channels in this batch: in "<singer> - <song>" re-uploads that side is not the song.
  const knownArtists = new Set([...(ctx.knownArtistKeys ?? []), ...ctx.stats.keys(), ...ctx.likedArtistCounts.keys(),
    ...candidates.map((c) => streakKeyOf(c.track.artist))])
  knownArtists.delete('')
  const excluded = new Set(ctx.excludeTitleKeys)
  for (const s of ctx.knownSongs ?? []) titleKeys(s.title, s.artist, knownArtists).forEach((k) => excluded.add(k))
  const seenIds = new Set<string>()
  const seenTitles = new Set<string>()
  const out: Candidate[] = []
  for (const c of candidates) {
    const { track } = c
    const ids = trackIdForms(track)
    if (ids.some((id) => ctx.excludeIds.has(id) || seenIds.has(id))) continue
    if (COMPILATION.test(track.title) || NOT_A_SONG.test(track.title)) continue
    // No length from YouTube usually means a live stream; songs from history may just lack it.
    if (track.duration <= 0 ? c.source !== 'history' : track.duration < MIN_SECONDS || track.duration > MAX_SECONDS) continue
    const tKeys = titleKeys(track.title, track.artist, knownArtists)
    if (tKeys.some((k) => excluded.has(k) || seenTitles.has(k))) continue
    ids.forEach((id) => seenIds.add(id))
    tKeys.forEach((k) => seenTitles.add(k))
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

/**
 * Maximal Marginal Relevance: picks `count` tracks in play order, trading relevance against likeness to the ones
 * already picked. Artist cooldown: after two songs in a row by one artist (counting `tailKeys`, the songs that play
 * right before these), a third one by that artist waits until another artist comes in between.
 */
export function mmrSelect(
  scored: Array<{ track: Track; score: number }>,
  count: number,
  lambda = 0.7,
  tailKeys: string[] = []
): Track[] {
  if (scored.length === 0) return []
  const min = Math.min(...scored.map((s) => s.score))
  const max = Math.max(...scored.map((s) => s.score))
  const pool = scored.map((s) => ({ track: s.track, rel: max > min ? (s.score - min) / (max - min) : 1 }))
  const picked: Track[] = []
  const order = [...tailKeys]
  while (picked.length < count && pool.length > 0) {
    const [prev, last] = order.slice(-2)
    const streak = prev && prev === last ? last : null
    let bestIdx = -1
    let bestVal = -Infinity
    pool.forEach((p, i) => {
      if (streak && streakKeyOf(p.track.artist) === streak) return
      const maxSim = picked.length ? Math.max(...picked.map((t) => similarity(p.track, t))) : 0
      const val = lambda * p.rel - (1 - lambda) * maxSim
      if (val > bestVal) {
        bestVal = val
        bestIdx = i
      }
    })
    if (bestIdx < 0) break // only the streak artist is left
    const track = pool.splice(bestIdx, 1)[0]!.track
    picked.push(track)
    order.push(streakKeyOf(track.artist))
  }
  return picked
}

export function rankCandidates(candidates: Candidate[], ctx: RankContext, count: number): Track[] {
  const kept = filterCandidates(candidates, ctx)
  const scored = kept.map((c) => ({ track: c.track, score: scoreCandidate(c, ctx) }))
  return mmrSelect(scored, count, 0.7, ctx.recentArtistKeys.slice(-2))
}
