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
    .replace(/vevo$/, ' ') // "ArijitSinghVEVO"
    .replace(/\b(vevo|official|music|channel)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function isLabelChannel(rawArtist?: string | null): boolean {
  const raw = (rawArtist || '').toLowerCase().replace(/\s*-\s*topic$/i, '').trim()
  if (!raw) return true
  return LABEL_CHANNELS.some((label) => raw === label || raw.startsWith(`${label} `))
}

/**
 * Same song, different upload: "Kesariya (Official Video) | Brahmastra" and "Kesariya - Lyrical | …" share a key.
 * `knownArtists` (artistKey values): a re-upload by another channel ("Ed Sheeran - Supermarket Flowers" on a lyrics
 * channel) drops the side that names a known artist, so it matches the singer's own upload.
 */
export function titleKey(title?: string | null, artist?: string | null, knownArtists?: ReadonlySet<string>): string {
  const clean = (s: string) =>
    s
      .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
      .replace(/\b(official|video|audio|lyrical|lyrics?|full|song|hd|4k|remastered)\b/g, ' ')
      // A slowed / lo-fi / 8D upload is the same song for "don't play it again".
      .replace(/\b(slowed|reverb|sped up|lo-?fi|8d)\b/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const lower = (title || '').toLowerCase()
  let main = lower.split(/\s[|•]\s/)[0] ?? ''
  // "Arijit Singh - Kesariya" (or "Kesariya - Arijit Singh") on Arijit Singh's channel is the song "Kesariya".
  const aKey = artist && !isLabelChannel(artist) ? artistKey(artist) : ''
  const parts = main.split(/\s[-–—]\s/)
  if (parts.length === 2) {
    const [left, right] = [artistKey(parts[0]), artistKey(parts[1])]
    const named = (k: string) => k !== '' && (k === aKey || knownArtists?.has(k) === true)
    if (aKey && left === aKey) main = parts[1]!
    else if (aKey && right === aKey) main = parts[0]!
    else if (named(left) && !named(right)) main = parts[1]!
    else if (named(right) && !named(left)) main = parts[0]!
  }
  return clean(main) || clean(lower)
}

/**
 * Every id one song can go by: its own id, its YouTube video ids, `yt-<video id>`, and the video id inside a
 * quick-play id (`yt-<video id>-<time>`). Two tracks sharing any of these are the same upload.
 */
export function trackIdForms(track: { id: string; youtubeVideoId?: string; audioVideoId?: string }): string[] {
  const fromId = /^yt[-:]([A-Za-z0-9_-]{11})(?:-\d+)?$/.exec(track.id)?.[1]
  const vids = new Set([track.youtubeVideoId, track.audioVideoId, fromId].filter((v): v is string => !!v))
  return [track.id, ...[...vids].flatMap((v) => [v, `yt-${v}`])]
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
