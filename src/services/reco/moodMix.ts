/**
 * Mood chips on Home: a quick mix for one mood, from the artists this user plays most.
 * No audio is read (YouTube audio can't be, and Spotify closed audio-features to new apps): the mood comes from the
 * search words ("Arijit Singh sad songs") and a small nudge from the song titles. Ranked like the Radio: songs heard
 * in the last 2 hours and songs skipped twice stay out, one artist never plays three times in a row.
 */
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { executeSearch } from '../search/searchService'
import { artistKey, isLabelChannel } from './artistKey'
import { loadListenEvents } from './listenSignals'
import { pickMixSeeds } from './weeklyMix'
import { rankCandidates, type Candidate } from './rank'

export type MoodId = 'chill' | 'romantic' | 'sad' | 'party' | 'workout' | 'focus'

export interface Mood {
  id: MoodId
  label: string
  /** Search words: "<artist> <words> songs". */
  words: string
  /** Titles that fit the mood move up a little, titles that clash move down. */
  boost: RegExp
  dampen: RegExp | null
}

export const MOODS: Mood[] = [
  { id: 'chill', label: 'Chill', words: 'chill', boost: /\b(chill|lo-?fi|acoustic|unplugged|soft|slowed)\b/i, dampen: /\b(bass boosted|club|dj)\b/i },
  { id: 'romantic', label: 'Romantic', words: 'romantic', boost: /\b(love|romantic|pyaa?r|ishq|mohabbat)\b/i, dampen: /\b(sad|breakup|bewafa)\b/i },
  { id: 'sad', label: 'Sad', words: 'sad', boost: /\b(sad|breakup|heartbreak|bewafa|dard|emotional)\b/i, dampen: /\b(party|dance|dj|remix)\b/i },
  { id: 'party', label: 'Party', words: 'party', boost: /\b(party|dance|dj|remix|club)\b/i, dampen: /\b(sad|slowed|lo-?fi|acoustic|unplugged)\b/i },
  { id: 'workout', label: 'Workout', words: 'energetic', boost: /\b(workout|gym|power|energy|energetic|motivation(al)?)\b/i, dampen: /\b(sad|slowed|lo-?fi|soft)\b/i },
  { id: 'focus', label: 'Focus', words: 'lofi', boost: /\b(lo-?fi|instrumental|piano|flute|calm)\b/i, dampen: /\b(party|dj|bass boosted)\b/i },
]

export const MOOD_MIX_SIZE = 15
const MAX_ARTISTS = 3
const PER_QUERY = 15

/** "Arijit Singh - Topic" / "ArijitSinghVEVO" → a name search understands. */
function searchName(artist: string): string {
  return artist.replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').trim()
}

/** One search per top artist ("Arijit Singh sad songs"); with fewer than two artists the mood alone is added. */
export function moodQueries(mood: Mood, artists: string[]): string[] {
  const byKey = new Map<string, string>()
  for (const a of artists) {
    if (isLabelChannel(a)) continue
    const key = artistKey(a)
    if (key && !byKey.has(key)) byKey.set(key, searchName(a))
  }
  const queries = [...byKey.values()].slice(0, MAX_ARTISTS).map((name) => `${name} ${mood.words} songs`)
  if (queries.length < 2) queries.push(`${mood.words} songs`)
  return queries
}

/** Builds a mix for `id` (network: a few song searches). Empty list = nothing found or no server answered. */
export async function buildMoodMix(id: MoodId, now: Date = new Date()): Promise<Track[]> {
  const mood = MOODS.find((m) => m.id === id)
  if (!mood) return []
  const { history, likedTracks } = useLibraryStore.getState()
  const seeds = pickMixSeeds(history, loadListenEvents(), likedTracks, MAX_ARTISTS + 2)
  const queries = moodQueries(mood, seeds.map((s) => s.artist))
  const lists = await Promise.all(
    queries.map((q) => executeSearch(q, 'songs').then((r) => r.results, () => [] as Track[]))
  )
  const candidates: Candidate[] = lists.flatMap((list) =>
    list.slice(0, PER_QUERY).map((track, rank) => ({ track, source: 'artist' as const, rank }))
  )
  const { buildRankContext } = await import('./radio') // own chunk, like the weekly mix
  const ctx = buildRankContext(null, { count: MOOD_MIX_SIZE, ignoreQueue: true, ignoreRecentArtists: true, now })
  const moodCtx = { ...ctx, daypart: { ...ctx.daypart, boost: mood.boost, dampen: mood.dampen } }
  return rankCandidates(candidates, moodCtx, MOOD_MIX_SIZE)
}
