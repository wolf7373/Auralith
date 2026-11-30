import type { Track } from '../../types'
import type { TrackSnapshot } from '../../stores/libraryTypes'
import { useLibraryStore } from '../../stores/libraryStore'
import { Heart } from '../ui'

interface LikeButtonProps {
  track: Track | TrackSnapshot
  size?: 'sm' | 'md'
  className?: string
}

/** Heart toggle. Liked = filled rose (Stitch tertiary). Stops the click so a row/card under it does not play. */
export function LikeButton({ track, size = 'md', className = '' }: LikeButtonProps) {
  const isLiked = useLibraryStore((s) => s.likedTrackIds.includes(track.id))
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const icon = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        toggleLike(track)
      }}
      aria-pressed={isLiked}
      aria-label={isLiked ? `Remove ${track.title} from liked songs` : `Add ${track.title} to liked songs`}
      className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-90 ${
        isLiked ? 'text-[var(--like)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
      } ${className}`}
    >
      <Heart className={`${icon} ${isLiked ? 'fill-current' : ''}`} />
    </button>
  )
}
