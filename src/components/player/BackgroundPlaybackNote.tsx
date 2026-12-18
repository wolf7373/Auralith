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
      className={`flex items-start gap-2 rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs text-[var(--text-primary)] ${className}`}
    >
      <p className="flex-1 leading-snug">{BACKGROUND_NOTE_TEXT}</p>
      <button
        type="button"
        onClick={dismissBackgroundNote}
        aria-label="Note band karo"
        className="p-0.5 rounded text-[var(--warning)] hover:text-[var(--text-primary)]"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
