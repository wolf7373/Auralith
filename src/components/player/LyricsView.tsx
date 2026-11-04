import { useEffect, useRef, useState, useMemo } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useLyricsStore } from '../../stores/lyricsStore'
import { findActiveLyricIndex } from '../../services/lyrics'
import {
  INTERLUDE_GAP_THRESHOLD,
  CHAR_SING_DURATION,
  MIN_LINE_SING_DURATION,
  PRE_LINE_RESUME_TIME,
} from '../../services/lyrics/config'
import { LyricsControls } from './LyricsControls'
import { LyricsLineItem } from './LyricsLineItem'
import { LyricsFindModal } from './LyricsFindModal'
import { LyricsLoadingState, LyricsPlainView, LyricsEmptyState } from './LyricsStates'
import { LyricsHeaderBanner } from './LyricsHeaderBanner'

export function LyricsView({ showHeader = false }: { showHeader?: boolean }) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const seek = usePlayerStore((s) => s.seek)

  const {
    status,
    lines,
    plainText,
    userOffset,
    isApproximate,
    fetchLyricsForTrack,
    setUserOffset,
    adjustUserOffset,
    resetUserOffset,
  } = useLyricsStore()

  const [isAlignMode, setIsAlignMode] = useState(false)
  const [isFindModalOpen, setIsFindModalOpen] = useState(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const activeLineRef = useRef<HTMLDivElement>(null)
  const manualScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [isManualScrolling, setIsManualScrolling] = useState(false)

  useEffect(() => {
    void fetchLyricsForTrack(currentTrack)
  }, [currentTrack, fetchLyricsForTrack])

  const activeIndex = useMemo(
    () => findActiveLyricIndex(lines, currentTime, userOffset),
    [lines, currentTime, userOffset]
  )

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

  const handleLineClick = (lineTime: number) => {
    if (isAlignMode) {
      setUserOffset(lineTime - currentTime)
      setIsAlignMode(false)
    } else {
      seek(Math.max(0, lineTime - userOffset))
    }
  }

  if (status === 'loading') return <LyricsLoadingState />
  if (status === 'plain' && plainText) return <LyricsPlainView plainText={plainText} />

  if (status === 'none' || (status === 'synced' && lines.length === 0)) {
    return (
      <>
        <LyricsEmptyState onFindLyrics={currentTrack ? () => setIsFindModalOpen(true) : undefined} />
        {currentTrack && (
          <LyricsFindModal track={currentTrack} isOpen={isFindModalOpen} onClose={() => setIsFindModalOpen(false)} />
        )}
      </>
    )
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

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 select-none">
      <LyricsHeaderBanner
        currentTrack={currentTrack}
        showHeader={showHeader}
        isApproximate={isApproximate}
        onActivateAlign={() => setIsAlignMode(true)}
      />

      <LyricsControls
        offset={userOffset}
        isAlignMode={isAlignMode}
        onToggleAlign={() => setIsAlignMode(!isAlignMode)}
        onAdjust={adjustUserOffset}
        onReset={resetUserOffset}
        onOpenFindModal={() => setIsFindModalOpen(true)}
      />

      <div
        ref={scrollContainerRef}
        onScroll={handleUserScroll}
        onWheel={handleUserScroll}
        onTouchMove={handleUserScroll}
        className="flex-1 overflow-y-auto p-4 space-y-2 min-h-0 scroll-smooth"
      >
        {lines.map((line, idx) => (
          <div key={`${line.time}-${idx}`}>
            <LyricsLineItem
              line={line}
              isActive={idx === activeIndex}
              lineDuration={idx === activeIndex ? lineDuration : 4}
              elapsedInLine={idx === activeIndex ? elapsedInLine : 0}
              onSeek={handleLineClick}
              lineRef={idx === activeIndex ? activeLineRef : undefined}
            />
            {idx === activeIndex && isInterlude && (
              <div className="py-2 text-center text-xs text-[var(--text-muted)] animate-pulse tracking-widest">♪</div>
            )}
          </div>
        ))}
      </div>

      {currentTrack && (
        <LyricsFindModal track={currentTrack} isOpen={isFindModalOpen} onClose={() => setIsFindModalOpen(false)} />
      )}
    </div>
  )
}
