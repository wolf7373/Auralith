import { useEffect, useRef, useState } from 'react'
import type { LyricLine } from '../../services/lyrics'
import {
  INTERLUDE_GAP_THRESHOLD,
  CHAR_SING_DURATION,
  MIN_LINE_SING_DURATION,
  PRE_LINE_RESUME_TIME,
} from '../../services/lyrics/config'
import { LyricsLineItem } from './LyricsLineItem'

interface LyricsSyncedListProps {
  lines: LyricLine[]
  activeIndex: number
  currentTime: number
  userOffset: number
  onSeek: (time: number) => void
  variant?: 'standard' | 'spotify'
}

export function LyricsSyncedList({
  lines,
  activeIndex,
  currentTime,
  userOffset,
  onSeek,
  variant = 'standard',
}: LyricsSyncedListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const activeLineRef = useRef<HTMLDivElement>(null)
  const manualScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [isManualScrolling, setIsManualScrolling] = useState(false)

  useEffect(() => {
    if (isManualScrolling || activeIndex === -1) return
    if (typeof activeLineRef.current?.scrollIntoView === 'function') {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [activeIndex, isManualScrolling])

  const handleUserScroll = () => {
    setIsManualScrolling(true)
    if (manualScrollTimerRef.current) clearTimeout(manualScrollTimerRef.current)
    manualScrollTimerRef.current = setTimeout(() => setIsManualScrolling(false), 4000)
  }

  const activeLine = activeIndex >= 0 ? lines[activeIndex] : null
  const nextLine = activeIndex >= 0 ? lines[activeIndex + 1] : null
  const lineDuration = activeLine && nextLine ? nextLine.time - activeLine.time : 4
  const effectiveTime = currentTime + userOffset
  const elapsedInLine = activeLine ? Math.max(0, effectiveTime - activeLine.time) : 0

  const isInterlude =
    activeLine &&
    nextLine &&
    lineDuration >= INTERLUDE_GAP_THRESHOLD &&
    elapsedInLine > Math.max(MIN_LINE_SING_DURATION, activeLine.text.length * CHAR_SING_DURATION) &&
    nextLine.time - effectiveTime > PRE_LINE_RESUME_TIME

  const maskStyle =
    variant === 'spotify'
      ? {
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
        }
      : undefined

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleUserScroll}
      onWheel={handleUserScroll}
      onTouchMove={handleUserScroll}
      style={maskStyle}
      className={`flex-1 overflow-y-auto min-h-0 scroll-smooth ${
        variant === 'spotify' ? 'p-6 pt-10 pb-16 space-y-4' : 'p-4 pt-6 space-y-2'
      }`}
    >
      {lines.map((line, idx) => (
        <div key={`${line.time}-${idx}`}>
          <LyricsLineItem
            line={line}
            isActive={idx === activeIndex}
            lineDuration={idx === activeIndex ? lineDuration : 4}
            elapsedInLine={idx === activeIndex ? elapsedInLine : 0}
            onSeek={onSeek}
            lineRef={idx === activeIndex ? activeLineRef : undefined}
            variant={variant}
          />
          {idx === activeIndex && isInterlude && (
            <div className="py-2 text-center text-xs text-[var(--text-muted)] animate-pulse tracking-widest">♪</div>
          )}
        </div>
      ))}
    </div>
  )
}

