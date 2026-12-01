import { useEffect, useRef } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'framer-motion'
import type { Track } from '../../types'
import { useSettingsStore } from '../../stores/settingsStore'
import { stage, useStageFlags } from '../../stage/stageState'
import { dragMonolith, primeFlip, setMonolith } from '../../motion/stageMotion'
import { useArrowKeySkip } from '../../hooks/useArrowKeySkip'
import { TrackArtwork } from './TrackArtwork'

interface MonolithCardProps {
  track: Track | null
  isPlaying: boolean
  hasPrev: boolean
  hasNext: boolean
  onNext: () => void
  onPrevious: () => void
  onTogglePlay: () => void
  /** Width of the slab; its height follows (1 : 1.22). */
  className?: string
}

const SWIPE_PX = 60
const SWIPE_VELOCITY = 300
const TURN_PX = 220

/**
 * The Now Playing cover. With the 3D stage running this box is only the slot: the glass slab is drawn by the stage
 * canvas behind the sheet, in this box's screen rect. Swipe turns the slab (past the threshold it skips, and the slab
 * keeps turning to the new cover); tap plays or pauses. Without the stage (weak phone, reduced motion, no WebGL)
 * it is a flat glass card with a CSS tilt.
 */
export function MonolithCard({ track, isPlaying, hasPrev, hasNext, onNext, onPrevious, onTogglePlay, className = 'w-[min(66vw,38dvh)]' }: MonolithCardProps) {
  const live = useStageFlags((s) => s.live)
  const swipeDirection = useSettingsStore((s) => s.swipeDirection)
  const reduce = useReducedMotion()
  const slotRef = useRef<HTMLDivElement>(null)
  const panned = useRef(false)
  const tilt = useMotionValue(0)
  const rotateY = useTransform(tilt, [-TURN_PX, TURN_PX], [-26, 26])

  useArrowKeySkip(onPrevious, onNext)

  useEffect(() => {
    const el = slotRef.current
    if (!live || !el) return
    stage.monolith.slot = el
    setMonolith(1)
    return () => {
      if (stage.monolith.slot === el) stage.monolith.slot = null
      setMonolith(0)
    }
  }, [live])

  const onPan = (_: unknown, info: PanInfo) => {
    panned.current = true
    if (live) dragMonolith(info.offset.x / TURN_PX)
    else tilt.set(Math.max(-TURN_PX, Math.min(TURN_PX, info.offset.x)))
  }

  const onPanEnd = (_: unknown, info: PanInfo) => {
    const { x } = info.offset
    const vx = info.velocity.x
    const isLeft = x < 0 || vx < -SWIPE_VELOCITY
    const goesNext = swipeDirection === 'reversed' ? isLeft : !isLeft
    if ((Math.abs(x) > SWIPE_PX || Math.abs(vx) > SWIPE_VELOCITY) && (goesNext ? hasNext : hasPrev)) {
      primeFlip(x < 0 ? -1 : 1)
      if (goesNext) onNext()
      else onPrevious()
    }
    if (live) dragMonolith(0, true)
    else animate(tilt, 0, reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 24 })
  }

  const label = `${track?.title ?? 'Nothing playing'} cover. Tap to ${isPlaying ? 'pause' : 'play'}, swipe for the next or previous song`

  return (
    <motion.div
      ref={slotRef}
      role="button"
      tabIndex={0}
      aria-label={label}
      data-testid="monolith-slot"
      data-live={live ? 'true' : 'false'}
      onPointerDown={() => (panned.current = false)}
      onPan={onPan}
      onPanEnd={onPanEnd}
      onTap={() => !panned.current && onTogglePlay()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        onTogglePlay()
      }}
      style={live ? undefined : { rotateY, transformPerspective: 900 }}
      className={`relative mx-auto aspect-[1/1.22] shrink-0 rounded-[28px] select-none touch-pan-y cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)] ${className}`}
    >
      {!live && (
        <div className="absolute inset-0 rounded-[28px] glass border border-[var(--border-hover)] overflow-hidden shadow-[0_30px_80px_-24px_var(--aura-1)]">
          <div className="absolute left-[7%] right-[7%] top-[5.7%] aspect-square rounded-[18px] overflow-hidden bg-[var(--bg-elevated)]">
            <TrackArtwork key={track?.id ?? 'empty'} track={track} size="hq720" alt={track?.title || 'Album art'} iconSize="lg" />
          </div>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[var(--color-primary-tint)] to-transparent" />
        </div>
      )}
    </motion.div>
  )
}
