import { usePlayerStore } from '../../stores/playerStore'
import { Volume2, VolumeX } from '../ui'
import { NowPlayingTransport } from '../player/NowPlayingTransport'

interface NowPlayingPageControlsProps {
  isPlaying?: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
}

/** Desktop Now Playing: transport in the middle, volume on the right. */
export function NowPlayingPageControls({ isPlaying: propIsPlaying, onTogglePlay, onNext, onPrevious }: NowPlayingPageControlsProps) {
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
      <NowPlayingTransport
        size="md"
        isPlaying={isPlaying}
        hasTrack={Boolean(currentTrack)}
        onTogglePlay={onTogglePlay}
        onNext={onNext}
        onPrevious={onPrevious}
      />
      <div className="flex items-center justify-end gap-2 pr-2">
        <button
          type="button"
          onClick={toggleMute}
          className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          aria-label={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-[var(--error)]" /> : <Volume2 className="w-4 h-4" />}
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
          className="w-24 h-1.5 bg-[var(--bg-elevated)] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary)] outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]"
          aria-label="Volume"
        />
      </div>
    </div>
  )
}
