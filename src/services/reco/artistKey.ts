/**
 * Artist and title keys for recommendations.
 *
 * A YouTube result's "artist" is its channel. For Indian film music that is often a label (T-Series, Saregama, …)
 * that uploads hundreds of singers, so a label never counts as "the same artist" for the cooldown or the stats.
 */

const LABEL_CHANNELS = [
  't-series', 'tseries', 'sony music india', 'sony music', 'zee music company', 'zee music', 'tips official',
  'tips music', 'saregama music', 'saregama', 'yrf', 'yash raj films', 'sr music', 'speed records', 'eros now music',
  'venus', 'shemaroo', 'white hill music', 'desi music factory', 'times music', 'universal music india',
  'aditya music', 'lahari music', 'think music india', 'sony music south', 'unknown artist', 'youtube video',
]

export function artistKey(rawArtist?: string | null): string {
  return (rawArtist || '')
    .toLowerCase()
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\b(vevo|official|music|channel)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function isLabelChannel(rawArtist?: string | null): boolean {
  const raw = (rawArtist || '').toLowerCase().replace(/\s*-\s*topic$/i, '').trim()
  if (!raw) return true
  return LABEL_CHANNELS.some((label) => raw === label || raw.startsWith(`${label} `))
}

/** Same song, different upload: "Kesariya (Official Video) | Brahmastra" and "Kesariya - Lyrical | …" share a key. */
export function titleKey(title?: string | null): string {
  const clean = (s: string) =>
    s
      .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
      .replace(/\b(official|video|audio|lyrical|lyrics?|full|song|hd|4k|remastered)\b/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const lower = (title || '').toLowerCase()
  return clean(lower.split(/\s[|•]\s/)[0] ?? '') || clean(lower)
}

export function titleTokens(title?: string | null): Set<string> {
  return new Set(
    (title || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .split(' ')
      .filter((t) => t.length > 2 && !/^(official|video|audio|lyrical|lyrics|song|full|the|and|feat|from)$/.test(t))
  )
}
