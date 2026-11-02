import AntSlider from 'antd/es/slider'

export interface SliderProps {
  value: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  tooltip?: {
    formatter?: (val?: number) => string
  }
  onChange?: (val: number) => void
  onChangeComplete?: (val: number) => void
  ariaLabel?: string
}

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
  return (
    <AntSlider
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      tooltip={tooltip}
      onChange={(v) => {
        if (typeof v === 'number' && onChange) {
          onChange(v)
        }
      }}
      onChangeComplete={(v) => {
        if (typeof v === 'number' && onChangeComplete) {
          onChangeComplete(v)
        }
      }}
      aria-label={ariaLabel}
    />
  )
}

