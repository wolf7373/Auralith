import type { Track } from '../../types'
import { Share2, PressScale, toast } from '../ui'
import { shareTrack } from '../../utils/shareTrack'

interface ShareTrackButtonProps {
  track: Track | null
  className?: string
  /** Icon only (desktop Now Playing toolbar). */
  compact?: boolean
}

/** "Share": YouTube link or the song name (local files). Copies to the clipboard when there is no share sheet. */
export function ShareTrackButton({ track, className = '', compact = false }: ShareTrackButtonProps) {
  const handleShare = async () => {
    if (!track) return
    const result = await shareTrack(track)
    if (result === 'copied') {
      toast.success(track.sourceType === 'youtube' ? 'Link copied' : 'Song name copied')
    } else if (result === 'failed') {
      toast.error('Could not share this song')
    }
  }

  return (
    <PressScale>
      <button
        type="button"
        onClick={() => void handleShare()}
        disabled={!track}
        title="Share"
        className={`flex items-center justify-center gap-2 h-11 ${
          compact ? 'w-11 text-[var(--text-secondary)] hover:text-[var(--text-primary)]' : 'px-3 text-[var(--text-primary)]'
        } rounded-xl text-sm font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ${className}`}
        aria-label="Share song"
      >
        <Share2 className={compact ? 'w-4 h-4' : 'w-5 h-5 text-[var(--color-primary-soft)]'} />
        {!compact && <span>Share</span>}
      </button>
    </PressScale>
  )
}
