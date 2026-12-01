/**
 * Time of day ("dayparting"). Without audio features for YouTube songs the only hint is the title, so the bias is
 * small: it reorders close candidates, it never pulls in a song the user would not get anyway.
 */

export type DaypartId = 'morning' | 'focus' | 'afternoon' | 'evening' | 'chill' | 'late-night'

export interface Daypart {
  id: DaypartId
  greeting: string
  /** What the Radio leans towards right now, in plain words (Home: "Radio leans towards …"). */
  leaning: string
  boost: RegExp | null
  dampen: RegExp | null
}

const CALM = /\b(lo-?fi|slowed|acoustic|unplugged|reprise|soft|sad|reverb|piano|female version)\b/i
const LOUD = /\b(remix|dj|party|bass boosted|dance|club|workout|gym|mashup)\b/i

/** The Home greeting follows the clock, not the daypart (12:30 is afternoon even though focus time runs to 13:00). */
function greetingFor(h: number): string {
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 23) return 'Good evening'
  return 'Late night'
}

export function getDaypart(date: Date = new Date()): Daypart {
  const h = date.getHours()
  const greeting = greetingFor(h)
  if (h >= 6 && h < 9) return { id: 'morning', greeting, leaning: 'easy, acoustic songs', boost: /\b(acoustic|unplugged|soft|piano)\b/i, dampen: /\b(bass boosted|club)\b/i }
  if (h >= 9 && h < 13) return { id: 'focus', greeting, leaning: 'steady songs for focus', boost: /\b(instrumental|lo-?fi|piano|flute)\b/i, dampen: null }
  if (h >= 13 && h < 17) return { id: 'afternoon', greeting, leaning: 'a little more energy', boost: LOUD, dampen: null }
  if (h >= 17 && h < 20) return { id: 'evening', greeting, leaning: 'high-energy songs', boost: LOUD, dampen: CALM }
  if (h >= 20 && h < 23) return { id: 'chill', greeting, leaning: 'calmer songs', boost: CALM, dampen: /\b(bass boosted|club)\b/i }
  return { id: 'late-night', greeting, leaning: 'slow and soft songs', boost: CALM, dampen: LOUD }
}

export function daypartBias(title: string, daypart: Daypart): number {
  let bias = 0
  if (daypart.boost?.test(title)) bias += 0.15
  if (daypart.dampen?.test(title)) bias -= 0.15
  return bias
}
