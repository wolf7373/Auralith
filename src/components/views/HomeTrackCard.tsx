import type { Track } from '../../types'
import { Play } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'

interface HomeTrackCardProps {
  track: Track
  onPlay: () => void
}

/** Square cover card used in the Home rows (Play again, For you this week). */
export function HomeTrackCard({ track, onPlay }: HomeTrackCardProps) {
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`Play ${track.title}`}
      className="group snap-start shrink-0 w-36 md:w-44 text-left cursor-pointer select-none"
    >
      <span className="relative block aspect-square rounded-2xl overflow-hidden bg-[var(--bg-elevated)] shadow-[var(--shadow-card)]">
        <TrackArtwork key={track.id} track={track} alt="" iconSize="md" />
        <span className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[var(--shadow-amber)] transition-transform group-hover:scale-110 group-active:scale-90">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </span>
      </span>
      <span className="mt-2 block text-sm font-semibold text-[var(--text-primary)] truncate">{track.title}</span>
      <span className="block text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</span>
    </button>
  )
}
