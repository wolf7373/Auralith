import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'framer-motion'
import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'
import { LocalCover } from '../views/LocalCover'
import { getTrackArtwork } from '../../utils/trackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'

export interface StackCard {
  track: Track
  /** Real source chip, e.g. the file format of a local file. */
  badge?: string | null
  onPlay: () => void
}

// Resting pose of the cards under the top one: a loose fanned pile.
const TILT = [0, -6, 5, -3, 7]
const SPRING = { type: 'spring', stiffness: 320, damping: 28 } as const
const THROW = 80

/**
 * A pile of up to 5 covers. Throw the top card left or right (or press the arrow keys on it) and it goes to the back;
 * tap it to play. While dragged it turns in 3D with your finger. Sideways only, so an up/down swipe on the pile still
 * scrolls the page. With reduced motion it does not drag and cards swap without animation; the arrow keys still work.
 */
export function SwipeStack({ cards, empty }: { cards: StackCard[]; empty: ReactNode }) {
  const [shift, setShift] = useState(0)
  const reduce = !!useReducedMotion()
  const pileRef = useRef<HTMLDivElement>(null)
  // The old top card turns inert, so if it had focus, the new top card takes it.
  const refocus = useRef(false)
  /** Reads the pending-focus flag and clears it, so only one card takes focus. */
  const takeFocus = useCallback(() => {
    const pending = refocus.current
    refocus.current = false
    return pending
  }, [])
  if (cards.length === 0) return <div className="relative aspect-square">{empty}</div>

  const n = cards.length
  const turn = (by: number) => {
    refocus.current = !!pileRef.current?.contains(document.activeElement)
    setShift((s) => (((s + by) % n) + n) % n)
  }
  return (
    <div ref={pileRef} className="relative aspect-square">
      {cards.map((card, i) => {
        const depth = (i - (shift % n) + n) % n
        return <Card key={card.track.id} card={card} depth={depth} count={n} reduce={reduce} onTurn={turn} takeFocus={takeFocus} />
      })}
    </div>
  )
}

interface CardProps {
  card: StackCard
  depth: number
  count: number
  reduce: boolean
  onTurn: (by: number) => void
  takeFocus: () => boolean
}

function Card({ card, depth, count, reduce, onTurn, takeFocus }: CardProps) {
  const x = useMotionValue(0)
  const rotateY = useTransform(x, [-140, 140], [-26, 26])
  const dragged = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const top = depth === 0
  const { track, badge, onPlay } = card

  useEffect(() => {
    if (!top || !takeFocus()) return
    buttonRef.current?.focus({ preventScroll: true })
  }, [top, takeFocus])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > THROW || Math.abs(info.velocity.x) > 600) onTurn(1)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    onTurn(e.key === 'ArrowRight' ? 1 : -1)
  }

  return (
    <motion.div
      className="absolute inset-0 [perspective:700px]"
      style={{ zIndex: count - depth, transformOrigin: '50% 100%' }}
      initial={false}
      animate={{ rotate: TILT[depth] ?? 0, scale: 1 - depth * 0.06, y: -depth * 9 }}
      transition={reduce ? { duration: 0 } : SPRING}
    >
      <motion.button
        ref={buttonRef}
        type="button"
        drag={top && !reduce && count > 1 ? 'x' : false}
        dragSnapToOrigin
        dragElastic={0.7}
        onPointerDown={() => {
          dragged.current = false
        }}
        onDragStart={() => {
          dragged.current = true
        }}
        onDragEnd={onDragEnd}
        // A click right after a drag is the drag letting go; keyboard and screen-reader clicks (detail 0) always play.
        onClick={(e) => (e.detail === 0 || !dragged.current) && onPlay()}
        onKeyDown={onKey}
        style={{ x, rotateY }}
        whileDrag={{ scale: 1.04, cursor: 'grabbing' }}
        tabIndex={top ? 0 : -1}
        aria-hidden={!top || undefined}
        inert={!top || undefined}
        aria-label={`Play ${track.title}`}
        aria-keyshortcuts={count > 1 ? 'ArrowLeft ArrowRight' : undefined}
        className="relative block w-full h-full rounded-[26px] overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[0_24px_50px_-26px_var(--aura-1)] text-left cursor-grab select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
      >
        {getTrackArtwork(track) ? <TrackArtwork key={track.id} track={track} alt="" iconSize="md" /> : <LocalCover track={track} topRight />}
        {badge && <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold glass text-[var(--text-primary)]">{badge}</span>}
        <span className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-[var(--bg-base)] via-[var(--bg-base)]/70 to-transparent">
          <span className="block text-sm font-semibold text-[var(--text-primary)] truncate">{track.title}</span>
          <span className="block text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</span>
        </span>
      </motion.button>
    </motion.div>
  )
}
