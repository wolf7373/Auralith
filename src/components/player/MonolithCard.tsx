import { useRef } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'framer-motion'
import type { Track } from '../../types'
import { useSettingsStore } from '../../stores/settingsStore'
import { useStageFlags } from '../../stage/stageState'
import { primeFlip } from '../../motion/stageMotion'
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
  className?: string
}

const SWIPE_PX = 60
const SWIPE_VELOCITY = 300
const TURN_PX = 220

/** Now Playing square cover card: swipe turns and skips tracks, tap plays or pauses. */
export function MonolithCard({ track, isPlaying, hasPrev, hasNext, onNext, onPrevious, onTogglePlay, className = 'w-[min(66vw,38dvh)]' }: MonolithCardProps) {
  const live = useStageFlags((s) => s.live)
  const swipeDirection = useSettingsStore((s) => s.swipeDirection)
  const reduce = useReducedMotion()
  const slotRef = useRef<HTMLDivElement>(null)
  const panned = useRef(false)
  const tilt = useMotionValue(0)
  const rotateY = useTransform(tilt, [-TURN_PX, TURN_PX], [-26, 26])

  useArrowKeySkip(onPrevious, onNext)

  const onPan = (_: unknown, info: PanInfo) => {
    panned.current = true
    tilt.set(Math.max(-TURN_PX, Math.min(TURN_PX, info.offset.x)))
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
    animate(tilt, 0, reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 24 })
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
      style={{ rotateY, transformPerspective: 900 }}
      className={`relative mx-auto aspect-square shrink-0 rounded-[28px] border border-[var(--border-subtle)] shadow-[0_24px_60px_-24px_var(--aura-1)] overflow-hidden bg-[var(--bg-elevated)] select-none touch-pan-y cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)] ${className}`}
    >
      <TrackArtwork key={track?.id ?? 'empty'} track={track} size="hq720" alt={track?.title || 'Album art'} iconSize="lg" />
    </motion.div>
  )
}
