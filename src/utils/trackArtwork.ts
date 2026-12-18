import type { Track } from '../types'

export type ArtworkSize = 'mq' | 'hq' | 'hq720'

export type TrackArtworkInput = Partial<Track> & { artwork?: string }

const isCollage = (url?: string) => Boolean(url && url.includes('mosaic.scdn.co'))

/**
 * Single helper to retrieve consistent artwork URL for any track.
 * Prefers explicit artwork / thumbnailUrl, or generates YouTube thumbnail URLs from video ID.
 */
export function getTrackArtwork(
  track: TrackArtworkInput | null | undefined,
  size: ArtworkSize = 'mq'
): string | undefined {
  if (!track) return undefined

  if (track.artwork && !isCollage(track.artwork)) return track.artwork

  if (track.youtubeVideoId) {
    const filename =
      size === 'hq720' ? 'hq720.jpg' : size === 'hq' ? 'hqdefault.jpg' : 'mqdefault.jpg'
    return `https://i.ytimg.com/vi/${track.youtubeVideoId}/${filename}`
  }

  if (track.thumbnailUrl && !isCollage(track.thumbnailUrl)) {
    if (track.thumbnailUrl.includes('i.ytimg.com/vi/')) {
      const match = track.thumbnailUrl.match(/i\.ytimg\.com\/vi\/([^/]+)/)
      if (match && match[1]) {
        const filename =
          size === 'hq720' ? 'hq720.jpg' : size === 'hq' ? 'hqdefault.jpg' : 'mqdefault.jpg'
        return `https://i.ytimg.com/vi/${match[1]}/${filename}`
      }
    }
    return track.thumbnailUrl
  }

  return undefined
}
