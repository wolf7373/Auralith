import { usePlayerStore } from '../../stores/playerStore'
import { cleanArtistName } from '../../utils/cleanArtist'
import { EqualizerIndicator } from './EqualizerIndicator'
import { TrackArtwork } from './TrackArtwork'

interface TrackSnippetProps {
  onOpenNowPlaying?: () => void
}

export function TrackSnippet({ onOpenNowPlaying }: TrackSnippetProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)

  return (
    <div
      onClick={onOpenNowPlaying}
      className="flex items-center gap-3.5 min-w-0 cursor-default select-none pr-4"
    >
      <div className="w-14 h-14 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex-shrink-0 overflow-hidden shadow-sm">
        <TrackArtwork
          key={currentTrack?.id || 'empty'}
          track={currentTrack}
          alt={currentTrack?.title || 'Track Art'}
          iconSize="md"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
            {currentTrack?.title || 'No Track Selected'}
          </span>
          <EqualizerIndicator />
        </div>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
          {currentTrack ? cleanArtistName(currentTrack.artist) : 'Ready to play'}
        </p>
      </div>
    </div>
  )
}
