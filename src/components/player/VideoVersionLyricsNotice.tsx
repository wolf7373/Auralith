import { AlertCircle } from '../ui'
import { usePlayerStore } from '../../stores/playerStore'
import { useLyricsStore } from '../../stores/lyricsStore'
import { isPlayingOfficialCut } from '../../utils/officialVideoCut'

export const VIDEO_VERSION_NOTICE_TEXT = 'Video version — lyrics timing alag ho sakti hai'
export const AUDIO_SYNC_BUTTON_TEXT = 'Audio par chalao (lyrics sync)'

/**
 * Lyrics-header chip while an official video more than 10s longer or shorter than the song's audio plays and
 * LRCLIB has no synced lyrics timed for the video: the lyrics shown are the audio's, so the video's intro (or a
 * film cut) shifts them.
 * One click plays the audio upload instead (setAudioOnlyForCurrentTrack), where the lyrics are in sync.
 * Nothing switches on its own unless "auto switch audio on mismatch" is turned on in settings (off by default).
 * On a film cut the user chose with "Video dekho", the button plays the full song again (back to auto, as
 * "Poora gaana" does), not a permanent audio-only choice.
 */
export function VideoVersionLyricsNotice() {
  const notice = useLyricsStore((s) => s.videoVersionNotice && s.status === 'synced')
  const canSwitch = usePlayerStore(
    (s) => s.currentTrack?.resolvedFrom === 'official' && Boolean(s.currentTrack.audioVideoId)
  )
  if (!notice || !canSwitch) return null

  return (
    <div
      data-testid="video-version-lyrics-notice"
      role="status"
      className="flex-shrink-0 px-3 py-1.5 bg-[var(--warning)]/10 border-y border-[var(--warning)]/25 flex items-center justify-between gap-2 text-[11px] text-[var(--warning)]"
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
        <span className="truncate">{VIDEO_VERSION_NOTICE_TEXT}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          const player = usePlayerStore.getState()
          void (isPlayingOfficialCut(player.currentTrack) ? player.playFullSongInsteadOfCut() : player.setAudioOnlyForCurrentTrack())
        }}
        className="px-2.5 py-1 rounded-full bg-[var(--warning)] text-[var(--on-accent)] text-[10px] font-semibold cursor-pointer flex-shrink-0"
      >
        {AUDIO_SYNC_BUTTON_TEXT}
      </button>
    </div>
  )
}
