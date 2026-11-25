import type { Track } from '../types'

/** The official film cut chosen with "Video dekho" is what plays now ("Poora gaana" / "Audio par chalao" go back). */
export function isPlayingOfficialCut(track: Track | null | undefined): boolean {
  const cut = track?.officialVideoCut
  return Boolean(cut && track?.resolvedFrom === 'official' && track.youtubeVideoId === cut.videoId)
}
