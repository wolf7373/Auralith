import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { Playlist } from '../../stores/libraryTypes'
import { ChevronRight } from '../ui'
import { PlaylistCard, NewPlaylistCard } from './PlaylistCard'
import { HomeShelfSeeAll } from '../views/HomeShelfSeeAll'

const MAX = 8
const CARD = 'snap-center shrink-0 w-40 md:w-48 will-change-transform'

/** Bends one card by its distance from the middle of the row: d is -1 at the left edge, 1 at the right edge. */
function bend(el: HTMLElement, d: number) {
  const c = Math.max(-1.6, Math.min(1.6, d))
  el.style.transform = `translate3d(0, ${c * c * 16}px, ${-Math.abs(c) * 90}px) rotateY(${-c * 24}deg) rotateZ(${c * 4}deg)`
  el.style.opacity = String(1 - Math.min(1, Math.abs(c)) * 0.3)
}

/**
 * Playlists on a curved 3D wall (CSS 3D, no WebGL): the card in the middle faces you, the ones to the sides turn and
 * sink back as you scroll. Native scroll with snap, so a phone swipe stays smooth; arrows on desktop; every card is a
 * normal button for taps and the keyboard. Flat with reduced motion. Top 8 playlists, then "All playlists".
 */
export function PlaylistGallery({ playlists, onCreate, onSeeAll }: { playlists: Playlist[]; onCreate: () => void; onSeeAll: () => void }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const shown = playlists.slice(0, MAX)
  const cards = shown.length + 1 + (playlists.length > MAX ? 1 : 0)
  const ids = shown.map((p) => p.id).join()

  // Start with the second card in the middle, so the first one shows on the left and the wall reads as a curve.
  useEffect(() => {
    const row = rowRef.current
    const second = row?.children[Math.min(1, row.children.length - 1)] as HTMLElement | undefined
    if (row && second) row.scrollLeft = second.offsetLeft + second.offsetWidth / 2 - row.clientWidth / 2
  }, [])

  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const items = () => Array.from(row.children) as HTMLElement[]
    if (reduce) {
      for (const el of items()) {
        el.style.transform = ''
        el.style.opacity = ''
      }
      return
    }
    let raf = 0
    const draw = () => {
      raf = 0
      const mid = row.scrollLeft + row.clientWidth / 2
      const half = row.clientWidth / 2 || 1
      // offsetLeft is the layout position, so the bend never feeds back into the measurement.
      for (const el of items()) bend(el, (el.offsetLeft + el.offsetWidth / 2 - mid) / half)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    draw()
    row.addEventListener('scroll', schedule, { passive: true })
    const ro = new ResizeObserver(schedule)
    ro.observe(row)
    return () => {
      row.removeEventListener('scroll', schedule)
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [reduce, cards, ids])

  const step = (dir: 1 | -1) => {
    const first = rowRef.current?.children[0] as HTMLElement | undefined
    rowRef.current?.scrollBy({ left: dir * ((first?.offsetWidth ?? 160) + 16), behavior: reduce ? 'auto' : 'smooth' })
  }

  if (playlists.length === 0) {
    return (
      <div className="pt-2 pb-4">
        <NewPlaylistCard onClick={onCreate} className="w-40 md:w-48" />
      </div>
    )
  }

  return (
    <div className="relative -mx-4 md:-mx-8">
      <div
        ref={rowRef}
        className="relative flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pt-4 pb-10 px-[calc(50%-5rem)] md:px-[calc(50%-6rem)] [perspective:1000px]"
      >
        {shown.map((pl) => (
          <PlaylistCard key={pl.id} playlist={pl} className={CARD} />
        ))}
        <NewPlaylistCard onClick={onCreate} className={CARD} />
        {playlists.length > MAX && (
          <div className={CARD}>
            <HomeShelfSeeAll label={`All ${playlists.length}`} onClick={onSeeAll} />
          </div>
        )}
      </div>
      {([-1, 1] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          onClick={() => step(dir)}
          aria-label={dir < 0 ? 'Previous playlists' : 'Next playlists'}
          className={`hidden md:flex absolute top-1/2 -translate-y-1/2 ${dir < 0 ? 'left-3' : 'right-3'} w-11 h-11 rounded-full glass items-center justify-center text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer transition-colors`}
        >
          <ChevronRight className={`w-5 h-5 ${dir < 0 ? 'rotate-180' : ''}`} />
        </button>
      ))}
    </div>
  )
}
