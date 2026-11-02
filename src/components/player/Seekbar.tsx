import { useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { Slider } from '../ui'

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function Seekbar() {
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const seek = usePlayerStore((s) => s.seek)

  const [isDragging, setIsDragging] = useState(false)
  const [dragValue, setDragValue] = useState(0)

  const displayTime = isDragging ? dragValue : currentTime
  const max = duration > 0 ? duration : 100

  const handleChange = (val: number) => {
    setIsDragging(true)
    setDragValue(val)
  }

  const handleChangeComplete = (val: number) => {
    setIsDragging(false)
    seek(val)
  }

  return (
    <div className="flex items-center gap-3 w-full max-w-xl">
      <span className="text-xs text-neutral-400 tabular-nums w-10 text-right select-none">
        {formatTime(displayTime)}
      </span>
      <div className="flex-1">
        <Slider
          value={displayTime}
          min={0}
          max={max}
          step={0.5}
          disabled={duration <= 0}
          tooltip={{
            formatter: (v) => formatTime(v ?? 0),
          }}
          onChange={handleChange}
          onChangeComplete={handleChangeComplete}
          ariaLabel="Track seekbar"
        />
      </div>
      <span className="text-xs text-neutral-500 tabular-nums w-10 select-none">
        {formatTime(duration)}
      </span>
    </div>
  )
}

// Backwards compatibility alias
export const SeekSlider = Seekbar

