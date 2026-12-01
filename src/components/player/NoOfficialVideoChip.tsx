import { createPortal } from 'react-dom'
import { usePlayerStore } from '../../stores/playerStore'
import { isPlayingOfficialCut } from '../../utils/officialVideoCut'

const CONTAINER_ID = 'yt-player-container'
export const NO_OFFICIAL_VIDEO_TEXT = 'Official video nahi mila · poora gaana chal raha hai'
export const VIDEO_CUT_BUTTON_TEXT = 'Video dekho'
export const FULL_SONG_BUTTON_TEXT = 'Poora gaana'
const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
const videoCutText = (seconds: number) => `Official video ${mmss(seconds)} ka hai · poora gaana chal raha hai`
const playingCutText = (seconds: number) => `Official video (${mmss(seconds)}) · gaana chhota hai`
const BUTTON_CLASS =
  'pointer-events-auto shrink-0 px-2 py-0.5 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] text-[11px] font-semibold hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--text-primary)]'

interface NoOfficialVideoChipProps {
  /** Video mode is on for a YouTube track and #yt-player-container exists. */
  active: boolean
}

/**
 * Small note over the video box when the resolver found no official video, so the full-length audio upload
 * (e.g. "- Topic" art) plays instead of a shorter video that would cut the song. Rendered inside
 * #yt-player-container, so it sits on whichever card the video is over (dock or now-playing). Not shown
 * when the user chose "Use audio only" or when an official video was found but is embed-blocked.
 * When the official video was rejected only for its length (a film cut), the note says how long it is and
 * "Video dekho" plays it (remembered for that song). While that cut plays, the note offers "Poora gaana", which
 * drops the choice and plays the full song again. The note itself stays click-through; only the button is not.
 */
export function NoOfficialVideoChip({ active }: NoOfficialVideoChipProps) {
  const mode = usePlayerStore((s) => {
    const t = s.currentTrack
    if (t?.sourceType !== 'youtube' || s.isEmbedBlocked) return null
    if (t.resolvedFrom === 'audio' && t.officialVideoMissing === true) return 'full-song'
    return isPlayingOfficialCut(t) ? 'cut' : null
  })
  const cutDuration = usePlayerStore((s) => s.currentTrack?.officialVideoCut?.duration)

  const container = active ? document.getElementById(CONTAINER_ID) : null
  if (!container || !mode) return null

  if (mode === 'cut' && cutDuration) {
    return createPortal(
      <span
        data-testid="official-video-cut-chip"
        role="status"
        className="absolute bottom-2 left-1/2 -translate-x-1/2 w-max max-w-[92%] flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[var(--bg-glass-strong)] backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] text-[11px] leading-snug text-center font-medium shadow-lg pointer-events-none select-none"
        style={{ zIndex: 'var(--z-video-chip)' }}
      >
        {playingCutText(cutDuration)}
        <button
          type="button"
          data-testid="play-full-song"
          onClick={() => void usePlayerStore.getState().playFullSongInsteadOfCut()}
          className={BUTTON_CLASS}
        >
          {FULL_SONG_BUTTON_TEXT}
        </button>
      </span>,
      container
    )
  }

  return createPortal(
    <span
      data-testid="no-official-video-chip"
      role="status"
      className="absolute bottom-2 left-1/2 -translate-x-1/2 w-max max-w-[92%] flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[var(--bg-glass-strong)] backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] text-[11px] leading-snug text-center font-medium shadow-lg pointer-events-none select-none"
      style={{ zIndex: 'var(--z-video-chip)' }}
    >
      {cutDuration ? videoCutText(cutDuration) : NO_OFFICIAL_VIDEO_TEXT}
      {cutDuration ? (
        <button
          type="button"
          data-testid="play-official-video-cut"
          onClick={() => void usePlayerStore.getState().playOfficialVideoCut()}
          className={BUTTON_CLASS}
        >
          {VIDEO_CUT_BUTTON_TEXT}
        </button>
      ) : null}
    </span>,
    container
  )
}
