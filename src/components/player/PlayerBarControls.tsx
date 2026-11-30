import { usePlayerStore } from '../../stores/playerStore'
import { Play, Pause, SkipForward, SkipBack, PressScale } from '../ui'
import { ShuffleButton } from './ShuffleButton'
import { RepeatButton } from './RepeatButton'

interface PlayerBarControlsProps {
  onNext: () => void
  onPrevious: () => void
  onTogglePlay: () => void
}

export function PlayerBarControls({ onNext, onPrevious, onTogglePlay }: PlayerBarControlsProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)

  return (
    <div className="flex items-center gap-5">
      <ShuffleButton />

      <PressScale>
        <button
          type="button"
          onClick={onPrevious}
          disabled={!currentTrack}
          className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title="Previous"
          aria-label="Previous track"
        >
          <SkipBack className="w-4 h-4" />
        </button>
      </PressScale>

      <PressScale>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!currentTrack}
          className="w-12 h-12 min-h-[44px] min-w-[44px] rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] flex items-center justify-center cursor-pointer disabled:opacity-40 shadow-[var(--shadow-amber)] hover:brightness-110 transition-all"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>
      </PressScale>

      <PressScale>
        <button
          type="button"
          onClick={onNext}
          className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Next"
          aria-label="Next track"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </PressScale>

      <RepeatButton />
    </div>
  )
}
