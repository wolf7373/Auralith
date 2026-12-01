import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { cleanArtistName } from '../../utils/cleanArtist'
import { trackBadge } from '../../utils/trackBadge'

gsap.registerPlugin(SplitText)

const SIZES = {
  lg: [
    [12, 'text-[2.5rem]'],
    [22, 'text-[2.05rem]'],
    [36, 'text-[1.65rem]'],
    [Infinity, 'text-[1.35rem]'],
  ],
  md: [
    [16, 'text-[2.25rem]'],
    [30, 'text-[1.8rem]'],
    [Infinity, 'text-[1.45rem]'],
  ],
} as const

const titleSize = (title: string, size: 'lg' | 'md') => SIZES[size].find(([max]) => title.length <= max)![1]

const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The song title set big in Unbounded (Hindi titles fall back to Poppins, Unbounded has no Devanagari). Words rise in
 * on a track change. Split by words, never by letters, so Devanagari matras stay joined. The element is keyed by the
 * song, so SplitText only ever touches a node React will not update again.
 */
function AnimatedTitle({ text, className }: { text: string; className: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return
    const ctx = gsap.context(() => {
      const split = SplitText.create(el, { type: 'words', mask: 'words', aria: 'none' })
      gsap.from(split.words, { yPercent: 105, opacity: 0, duration: 0.85, ease: 'power4.out', stagger: 0.07 })
    }, el)
    return () => ctx.revert()
  }, [])
  // Screen readers (and text search) get the whole title from the heading; the split copy is only drawn.
  return (
    <>
      <h2 className="sr-only">{text}</h2>
      <div ref={ref} aria-hidden className={className}>
        {text}
      </div>
    </>
  )
}

interface NowPlayingHeadlineProps {
  track: Track | null
  size?: 'lg' | 'md'
}

/** Big title, then the artist with the real source chip (YT, or the local file format). */
export function NowPlayingHeadline({ track, size = 'lg' }: NowPlayingHeadlineProps) {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const badge = track ? trackBadge(track, vault) : null
  const title = track?.title || 'Nothing playing'

  return (
    <div className="w-full min-w-0 text-left">
      <AnimatedTitle
        key={`${track?.id ?? 'none'}|${title}`}
        text={title}
        className={`font-display font-extrabold leading-[1.04] tracking-[-0.02em] text-[var(--text-primary)] line-clamp-2 break-words [text-wrap:balance] ${titleSize(title, size)}`}
      />
      <div className="mt-2 flex items-center gap-2 min-w-0">
        <p className="text-base font-medium text-[var(--text-secondary)] truncate">{track ? cleanArtistName(track.artist) : 'Pick a song to start'}</p>
        {badge && (
          <span className="shrink-0 px-2 py-0.5 rounded-md text-label font-semibold bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
            {badge}
          </span>
        )}
      </div>
    </div>
  )
}
