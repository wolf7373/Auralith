import { createPortal } from 'react-dom'
import { usePlayerStore } from '../../stores/playerStore'

const CONTAINER_ID = 'yt-player-container'
export const NO_OFFICIAL_VIDEO_TEXT = 'Official video nahi mila · poora gaana chal raha hai'

interface NoOfficialVideoChipProps {
  /** Video mode is on for a YouTube track and #yt-player-container exists. */
  active: boolean
}

/**
 * Small note over the video box when the resolver found no official video, so the full-length audio upload
 * (e.g. "- Topic" art) plays instead of a shorter video that would cut the song. Rendered inside
 * #yt-player-container, so it sits on whichever card the video is over (dock or now-playing). Not shown
 * when the user chose "Use audio only" or when an official video was found but is embed-blocked.
 */
export function NoOfficialVideoChip({ active }: NoOfficialVideoChipProps) {
  const show = usePlayerStore(
    (s) =>
      s.currentTrack?.sourceType === 'youtube' &&
      s.currentTrack.resolvedFrom === 'audio' &&
      s.currentTrack.officialVideoMissing === true &&
      !s.isEmbedBlocked
  )

  const container = active ? document.getElementById(CONTAINER_ID) : null
  if (!container || !show) return null

  return createPortal(
    <span
      data-testid="no-official-video-chip"
      role="status"
      className="absolute bottom-2 left-1/2 -translate-x-1/2 w-max max-w-[92%] px-2.5 py-0.5 rounded-full bg-black/70 text-white/90 text-[11px] leading-snug text-center font-medium shadow-lg pointer-events-none select-none"
      style={{ zIndex: 'var(--z-video-chip)' }}
    >
      {NO_OFFICIAL_VIDEO_TEXT}
    </span>,
    container
  )
}
