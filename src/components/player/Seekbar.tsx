import { useState, useRef, useCallback } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useUIStore } from '../../stores/uiStore'

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

/** 'inline': times left and right of the bar (player bar). 'stacked': times under the bar, remaining on the right (Now Playing). */
export function Seekbar({ variant = 'inline' }: { variant?: 'inline' | 'stacked' }) {
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const seek = usePlayerStore((s) => s.seek)
  const isLowTier = useUIStore((s) => s.performanceTier === 'low')

  const [isDragging, setIsDragging] = useState(false)
  const [dragTime, setDragTime] = useState(0)
  const trackRef = useRef<HTMLDivElement>(null)

  const clampedCurrent = duration > 0 ? Math.min(currentTime, duration) : currentTime
  const displayTime = isDragging ? dragTime : clampedCurrent
  const max = duration > 0 ? duration : 100
  const progressPercent = Math.max(0, Math.min(100, (displayTime / max) * 100))
  const showWave = isPlaying && !isLowTier
  const stacked = variant === 'stacked'

  const calculateTimeFromPointer = useCallback(
    (clientX: number): number => {
      if (!trackRef.current || duration <= 0) return 0
      const rect = trackRef.current.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      return ratio * duration
    },
    [duration]
  )

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (duration <= 0) return
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setIsDragging(true)
    const newTime = calculateTimeFromPointer(e.clientX)
    setDragTime(newTime)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || duration <= 0) return
    const newTime = calculateTimeFromPointer(e.clientX)
    setDragTime(newTime)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    const commitTime = calculateTimeFromPointer(e.clientX)
    setIsDragging(false)
    seek(commitTime)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return
    const step = 5
    let newTime = displayTime
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') newTime = Math.max(0, displayTime - step)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') newTime = Math.min(duration, displayTime + step)
    else if (e.key === 'Home') newTime = 0
    else if (e.key === 'End') newTime = duration
    else return
    e.preventDefault()
    seek(newTime)
  }

  const waveD = 'M 0 6 Q 10 0, 20 6 T 40 6 T 60 6 T 80 6 T 100 6 T 120 6 T 140 6 T 160 6 T 180 6 T 200 6 T 220 6 T 240 6 T 260 6 T 280 6 T 300 6 T 320 6 T 340 6 T 360 6 T 380 6 T 400 6 T 420 6 T 440 6 T 460 6 T 480 6 T 500 6 T 520 6 T 540 6 T 560 6 T 580 6 T 600 6'

  return (
    <div className={`w-full select-none group ${stacked ? 'grid grid-cols-2 gap-y-1' : 'flex items-center gap-3 max-w-xl'}`}>
      <span className={`text-xs text-[var(--text-secondary)] tabular-nums font-medium ${stacked ? 'order-2' : 'w-10 text-right'}`}>
        {formatTime(displayTime)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Track seekbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(displayTime)}
        aria-valuetext={`${formatTime(displayTime)} of ${formatTime(duration)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setIsDragging(false)}
        onKeyDown={handleKeyDown}
        className={`relative h-6 flex items-center cursor-pointer ${stacked ? 'col-span-2 order-1' : 'flex-1'} outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)] rounded-full`}
      >
        {/* Background track */}
        <div className={`relative w-full bg-[var(--bg-highest)] rounded-full overflow-hidden ${stacked ? 'h-1.5' : 'h-1'}`}>
          {/* Played progress fill */}
          <div
            className="h-full bg-gradient-to-r from-[var(--color-primary)] from-60% to-[var(--accent-secondary)] rounded-full transition-[width] duration-75"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Wavy SVG overlay in playing mode */}
        {showWave && (
          <div
            className="absolute inset-0 pointer-events-none flex items-center overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - progressPercent}% 0 0)` }}
          >
            <svg
              className="w-[600px] h-3 animate-wave stroke-[var(--color-primary)] flex-shrink-0"
              viewBox="0 0 600 12"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <path d={waveD} />
            </svg>
          </div>
        )}

        {/* Thumb Knob */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[var(--color-primary)] border-[3px] border-[var(--text-primary)] shadow-[var(--shadow-amber)] transition-transform duration-100 ease-out pointer-events-none group-hover:scale-125"
          style={{
            left: `calc(${progressPercent}% - 8px)`,
            transform: isDragging ? 'translateY(-50%) scale(1.3)' : undefined,
          }}
        />
      </div>

      <span className={`text-xs text-[var(--text-muted)] tabular-nums font-medium ${stacked ? 'order-3 text-right' : 'w-10'}`}>
        {stacked && duration > 0 ? `-${formatTime(duration - displayTime)}` : formatTime(duration)}
      </span>
    </div>
  )
}

// Backwards compatibility alias
export const SeekSlider = Seekbar
