import { useEffect, useRef, type CSSProperties } from 'react'

export interface SliderProps {
  value: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  tooltip?: {
    formatter?: (val?: number) => string
  }
  /** Fires while the value moves (drag, keys). */
  onChange?: (val: number) => void
  /** Fires once the user lets go (pointer up, touch end) or after each key step. */
  onChangeComplete?: (val: number) => void
  ariaLabel?: string
}

/** Native range input (keyboard, touch and screen readers built in), styled by `.auralith-range` in index.css. */
export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  tooltip,
  onChange,
  onChangeComplete,
  ariaLabel,
}: SliderProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  // React's onChange on a range input fires on every move; the native `change` event fires on release.
  useEffect(() => {
    const el = inputRef.current
    if (!el || !onChangeComplete) return
    const onCommit = () => onChangeComplete(Number(el.value))
    el.addEventListener('change', onCommit)
    return () => el.removeEventListener('change', onCommit)
  }, [onChangeComplete])

  const span = max - min
  const fill = span > 0 ? ((Math.min(max, Math.max(min, value)) - min) / span) * 100 : 0
  const label = tooltip?.formatter?.(value)

  return (
    <input
      ref={inputRef}
      type="range"
      className="auralith-range"
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-valuetext={label}
      title={label}
      style={{ '--range-fill': `${fill}%` } as CSSProperties}
      onChange={(e) => onChange?.(Number(e.target.value))}
    />
  )
}
