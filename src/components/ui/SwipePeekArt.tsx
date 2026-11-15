import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'

interface SwipePeekArtProps {
  prevTrack: Track | null
  nextTrack: Track | null
  dragX: number
}

export function SwipePeekArt({ prevTrack, nextTrack, dragX }: SwipePeekArtProps) {
  // If no drag is occurring, hide peek previews
  if (Math.abs(dragX) < 10) return null

  // dragX > 0 means swiping right; dragX < 0 means swiping left
  const isRightDrag = dragX > 0
  const activeTrack = isRightDrag ? prevTrack : nextTrack

  if (!activeTrack) return null

  return (
    <div
      className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none transition-opacity duration-150"
      style={{
        transform: 'scale(0.9)',
        opacity: Math.min(0.5, Math.abs(dragX) / 160),
      }}
      aria-hidden="true"
    >
      <div className="w-full h-full rounded-3xl overflow-hidden flex items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-lg">
        {activeTrack.thumbnailUrl && (
          <img
            src={activeTrack.thumbnailUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover blur-xl opacity-30"
          />
        )}
        <TrackArtwork
          track={activeTrack}
          alt={activeTrack.title}
          iconSize="lg"
          className="relative z-10 max-w-full max-h-full object-contain"
        />
      </div>
    </div>
  )
}
