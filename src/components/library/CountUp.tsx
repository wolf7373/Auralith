import { useLayoutEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'framer-motion'

const EASE = [0.16, 1, 0.3, 1] as const

/**
 * A number that counts up to its value (and on to the next one when it changes, e.g. when the saved files finish
 * loading). The digits are written straight into the span, so React does not re-render per frame. Hidden from screen
 * readers: the caller gives them the final sentence. Shows the value at once with reduced motion.
 */
export function CountUp({ value, decimals = 0, className = '' }: { value: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const reduce = useReducedMotion()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const write = (v: number) => {
      shown.current = v
      el.textContent = v.toFixed(decimals)
    }
    if (reduce) {
      write(value)
      return
    }
    write(shown.current)
    const run = animate(shown.current, value, { duration: 1.2, ease: EASE, onUpdate: write })
    return () => run.stop()
  }, [value, decimals, reduce])

  return <span ref={ref} aria-hidden className={`tabular-nums ${className}`} />
}
