import { useSyncExternalStore } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import {
  BACKGROUND_NOTE_TEXT,
  dismissBackgroundNote,
  isBackgroundNoteDismissed,
  subscribeBackgroundNote,
  youTubeMayPauseOnLock,
} from '../../utils/backgroundPlayback'
import { X } from '../ui/Icons'

/** One-time, dismissable: mobile Chrome/Safari only, while a YouTube track is the current track. */
export function BackgroundPlaybackNote({ className = '' }: { className?: string }) {
  const isYouTube = usePlayerStore((s) => s.currentTrack?.sourceType === 'youtube')
  const dismissed = useSyncExternalStore(subscribeBackgroundNote, isBackgroundNoteDismissed)
  if (dismissed || !isYouTube || !youTubeMayPauseOnLock()) return null

  return (
    <div
      role="note"
      data-testid="background-playback-note"
      className={`flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ${className}`}
    >
      <p className="flex-1 leading-snug">{BACKGROUND_NOTE_TEXT}</p>
      <button
        type="button"
        onClick={dismissBackgroundNote}
        aria-label="Note band karo"
        className="p-0.5 rounded text-amber-300 hover:text-amber-100"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
