import type { PointerEvent } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import type { Track } from '../../types'
import { Play } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { LocalCover } from './LocalCover'
import { getTrackArtwork } from '../../utils/trackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'

interface HomeTrackCardProps {
  track: Track
  onPlay: () => void
  /** Real source chip on the cover, e.g. the file format of a local file. */
  badge?: string | null
}

const TILT = 12
const SPRING = { stiffness: 220, damping: 20, mass: 0.6 }

/**
 * Square cover card for the Home shelves (Play again, Liked songs, Your files, mixes). With a mouse the cover tilts
 * towards the pointer in 3D and a soft glare follows it; on touch it only presses in.
 */
export function HomeTrackCard({ track, onPlay, badge }: HomeTrackCardProps) {
  const reduce = useReducedMotion()
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const sx = useSpring(px, SPRING)
  const sy = useSpring(py, SPRING)
  const rotateY = useTransform(sx, [0, 1], [-TILT, TILT])
  const rotateX = useTransform(sy, [0, 1], [TILT, -TILT])
  const gx = useTransform(sx, (v) => `${v * 100}%`)
  const gy = useTransform(sy, (v) => `${v * 100}%`)
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, var(--card-glare), transparent 58%)`

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.width)
  }
  const onLeave = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <motion.button
      type="button"
      onClick={onPlay}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      whileTap={reduce ? undefined : { scale: 0.95 }}
      aria-label={`Play ${track.title}`}
      className="group snap-start shrink-0 w-36 md:w-44 text-left cursor-pointer select-none outline-none focus-visible:[&>span:first-child]:ring-2 focus-visible:[&>span:first-child]:ring-[var(--aura-1)]"
    >
      <motion.span
        style={{ rotateX, rotateY, transformPerspective: 700 }}
        className="relative block aspect-square rounded-[22px] overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] transition-shadow duration-300 group-hover:shadow-[0_26px_50px_-22px_var(--aura-1)]"
      >
        {getTrackArtwork(track) ? <TrackArtwork key={track.id} track={track} alt="" iconSize="md" /> : <LocalCover track={track} />}
        <motion.span aria-hidden style={{ backgroundImage: glare }} className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        {badge && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold glass text-[var(--text-primary)]">{badge}</span>
        )}
        <span className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[0_0_22px_-4px_var(--aura-1)] transition-transform duration-300 md:translate-y-1 md:opacity-90 group-hover:translate-y-0 group-hover:opacity-100 group-hover:scale-105">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </span>
      </motion.span>
      <span className="mt-2.5 block text-sm font-semibold text-[var(--text-primary)] truncate">{track.title}</span>
      <span className="block text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</span>
    </motion.button>
  )
}
