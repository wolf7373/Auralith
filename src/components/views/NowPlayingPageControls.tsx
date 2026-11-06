import { usePlayerStore } from '../../stores/playerStore'
import {
  Play, Pause, SkipForward, SkipBack,
  Volume2, VolumeX, PressScale,
} from '../ui'
import { ShuffleButton } from '../player/ShuffleButton'
import { RepeatButton } from '../player/RepeatButton'

interface NowPlayingPageControlsProps {
  isPlaying?: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
}

export function NowPlayingPageControls({
  isPlaying: propIsPlaying,
  onTogglePlay,
  onNext,
  onPrevious,
}: NowPlayingPageControlsProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const storeIsPlaying = usePlayerStore((s) => s.isPlaying)
  const isPlaying = propIsPlaying ?? storeIsPlaying
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
      <div />
      <div className="flex items-center justify-center gap-4">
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
            className="w-12 h-12 min-h-[44px] min-w-[44px] rounded-full bg-[var(--text-primary)] text-[var(--bg-base)] flex items-center justify-center shadow-lg cursor-pointer disabled:opacity-40"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>
        </PressScale>

        <PressScale>
          <button
            type="button"
            onClick={onNext}
            className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Next"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </PressScale>

        <RepeatButton />
      </div>

      <div className="flex items-center justify-end gap-2 pr-2">
        <button
          type="button"
          onClick={toggleMute}
          className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          aria-label={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={isMuted ? 0 : volume}
          onChange={(e) => {
            const val = parseFloat(e.target.value)
            setVolume(val)
            if (isMuted && val > 0) toggleMute()
          }}
          className="w-24 h-1.5 bg-[var(--bg-elevated)] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary)]"
          aria-label="Volume"
        />
      </div>
    </div>
  )
}
