import { Slider } from './Slider'
import { Volume2, VolumeX } from './Icons'

export interface VolumeSliderProps {
  volume: number
  isMuted: boolean
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
}

export function VolumeSlider({
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
}: VolumeSliderProps) {
  const effectiveValue = isMuted ? 0 : volume

  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <button
        type="button"
        onClick={onToggleMute}
        className="w-11 h-11 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        aria-label={isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted || effectiveValue === 0 ? (
          <VolumeX className="w-5 h-5 text-[var(--text-muted)]" />
        ) : (
          <Volume2 className="w-5 h-5" />
        )}
      </button>
      <div className="w-20">
        <Slider
          value={effectiveValue}
          min={0}
          max={1}
          step={0.01}
          tooltip={{
            formatter: (v) => `${Math.round((v ?? 0) * 100)}%`,
          }}
          onChange={onVolumeChange}
          onChangeComplete={onVolumeChange}
          ariaLabel="Volume slider"
        />
      </div>
    </div>
  )
}

