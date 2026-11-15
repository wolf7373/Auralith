import type { Track } from '../../types'

/**
 * Extracts and normalizes the primary artist from an artist string.
 * Splits on common collaboration delimiters: "feat.", "ft.", "&", ",", "/", ";", " x ".
 */
export function getPrimaryArtist(artistStr?: string | null): string {
  if (!artistStr) return ''
  const trimmed = artistStr.trim()
  if (!trimmed || /^unknown(\s+artist)?$/i.test(trimmed)) return ''

  // Split on collaboration separators
  const parts = trimmed.split(/\s+(?:feat\.?|ft\.?|featuring|with|x)\s+|[,&/;]/i)
  const primary = (parts[0] || '').trim().toLowerCase()
  // Clean surrounding quotes or brackets
  const cleaned = primary.replace(/^[[({\s"']+|[\])}\s"']+$/g, '').trim()
  return cleaned
}

/**
 * Artist-spread shuffle algorithm:
 * 1. Groups tracks by primary artist.
 * 2. Shuffles each artist group internally.
 * 3. Assigns each track in a group of size N a positionKey = (i + jitter) / N,
 *    where jitter is a random number between 0 and 1.
 * 4. Unknown artist tracks each receive an independent uniform random key in [0, 1).
 * 5. Sorts all tracks by positionKey ascending.
 * 6. Guarantees uniform spread of an artist's tracks across the queue while
 *    preserving randomness and never crashing even if an artist represents >50% of the queue.
 */
export function artistSpreadShuffle(
  tracks: Track[],
  options?: {
    currentTrackId?: string
    rng?: () => number
  }
): Track[] {
  if (tracks.length <= 1) return [...tracks]

  const rng = options?.rng || Math.random
  const currentTrackId = options?.currentTrackId

  // If a current track is specified, separate it to keep at index 0
  let currentTrack: Track | null = null
  const candidates: Track[] = []

  for (const t of tracks) {
    if (!currentTrack && currentTrackId && t.id === currentTrackId) {
      currentTrack = t
    } else {
      candidates.push(t)
    }
  }

  if (candidates.length <= 1) {
    return currentTrack ? [currentTrack, ...candidates] : candidates
  }

  // 1. Group candidates by primary artist
  const artistGroups = new Map<string, Track[]>()
  const unknownTracks: Track[] = []

  for (const track of candidates) {
    const artist = getPrimaryArtist(track.artist)
    if (!artist) {
      unknownTracks.push(track)
    } else {
      const list = artistGroups.get(artist)
      if (list) {
        list.push(track)
      } else {
        artistGroups.set(artist, [track])
      }
    }
  }

  interface KeyedTrack {
    track: Track
    key: number
  }
  const keyedTracks: KeyedTrack[] = []

  // 2. Process each artist group
  for (const group of artistGroups.values()) {
    // Shuffle group internally (Fisher-Yates)
    const shuffledGroup = [...group]
    for (let i = shuffledGroup.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const temp = shuffledGroup[i]!
      shuffledGroup[i] = shuffledGroup[j]!
      shuffledGroup[j] = temp
    }

    const n = shuffledGroup.length
    for (let i = 0; i < n; i++) {
      const jitter = rng()
      const key = (i + jitter) / n
      keyedTracks.push({ track: shuffledGroup[i]!, key })
    }
  }

  // 3. Process unknown tracks (each acts as an independent 1-song group)
  for (const track of unknownTracks) {
    keyedTracks.push({ track, key: rng() })
  }

  // 4. Sort by key ascending
  keyedTracks.sort((a, b) => a.key - b.key)

  const result = keyedTracks.map((k) => k.track)
  return currentTrack ? [currentTrack, ...result] : result
}
