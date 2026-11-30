import type { Track } from '../types'
import { cleanArtistName } from './cleanArtist'

export interface TrackShareData {
  title: string
  text: string
  url?: string
}

/** What gets shared: a YouTube song shares its watch link, a local file shares only "Title – Artist" (no file). */
export function buildShareData(track: Track): TrackShareData {
  const artist = cleanArtistName(track.artist)
  const text = artist ? `${track.title} – ${artist}` : track.title
  if (track.sourceType === 'youtube' && track.youtubeVideoId) {
    return { title: track.title, text, url: `https://www.youtube.com/watch?v=${track.youtubeVideoId}` }
  }
  return { title: track.title, text }
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

/** Web Share sheet when the browser has one, else copy the link (or the song name) to the clipboard. */
export async function shareTrack(track: Track): Promise<ShareResult> {
  const data = buildShareData(track)
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
      // Fall through to the clipboard (e.g. NotAllowedError when share is blocked).
    }
  }
  try {
    await navigator.clipboard.writeText(data.url ?? data.text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
