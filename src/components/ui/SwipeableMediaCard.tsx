import { useState, useEffect, useRef } from 'react'
import { motion, useReducedMotion, type PanInfo } from 'framer-motion'
import type { Track } from '../../types'
import { useSettingsStore } from '../../stores/settingsStore'
import { usePlayerStore } from '../../stores/playerStore'
import { TrackArtwork } from '../player/TrackArtwork'
import { SwipePeekArt } from './SwipePeekArt'

interface SwipeableMediaCardProps {
  currentTrack: Track | null
  prevTrack: Track | null
  nextTrack: Track | null
  isVideoMode: boolean
  isYouTube: boolean
  onNext: () => void
  onPrevious: () => void
  onTogglePlay: () => void
  className?: string
}

const SWIPE_THRESHOLD = 60
const VELOCITY_THRESHOLD = 300

export function SwipeableMediaCard({
  currentTrack,
  prevTrack,
  nextTrack,
  isVideoMode,
  isYouTube,
  onNext,
  onPrevious,
  onTogglePlay,
  className = '',
}: SwipeableMediaCardProps) {
  const [dragX, setDragX] = useState(0)
  const [exitX, setExitX] = useState<number | null>(null)
  const isReducedMotion = useReducedMotion()
  const swipeDirection = useSettingsStore((s) => s.swipeDirection)
  const isEmbedBlocked = usePlayerStore((s) => s.isEmbedBlocked || Boolean(s.errorMessage && /101|150|embed/i.test(s.errorMessage)))
  const dragStartTimeRef = useRef(0)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onPrevious()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onNext, onPrevious])

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const { x: offsetX, y: offsetY } = info.offset
    const { x: velocityX } = info.velocity
    const isQuick = Math.abs(velocityX) > VELOCITY_THRESHOLD
    const isPastThreshold = Math.abs(offsetX) > SWIPE_THRESHOLD

    if (Math.abs(offsetX) < 6 && Math.abs(offsetY) < 6 && Date.now() - dragStartTimeRef.current < 300) {
      setDragX(0)
      onTogglePlay()
      return
    }

    if (isPastThreshold || isQuick) {
      const isLeftSwipe = offsetX < 0 || velocityX < -VELOCITY_THRESHOLD
      const triggersNext = swipeDirection === 'reversed' ? isLeftSwipe : !isLeftSwipe
      const canProceed = triggersNext ? Boolean(nextTrack) : Boolean(prevTrack)

      if (canProceed) {
        setExitX(offsetX > 0 ? 300 : -300)
        setTimeout(() => {
          if (triggersNext) onNext()
          else onPrevious()
          setExitX(null)
          setDragX(0)
        }, isReducedMotion ? 0 : 160)
        return
      }
    }
    setDragX(0)
  }

  return (
    <div className={`relative w-full aspect-video max-h-[calc(100dvh-260px)] mx-auto rounded-3xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] shadow-2xl flex items-center justify-center select-none touch-pan-y ${className}`}>
      <SwipePeekArt prevTrack={prevTrack} nextTrack={nextTrack} dragX={dragX} />

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -300, right: 300 }}
        dragElastic={0.2}
        onDragStart={() => { dragStartTimeRef.current = Date.now() }}
        onDrag={(_, info) => setDragX(info.offset.x)}
        onDragEnd={handleDragEnd}
        onTap={() => {
          if (Math.abs(dragX) < 6) {
            onTogglePlay()
          }
        }}
        animate={exitX !== null ? { x: exitX, opacity: 0 } : { x: 0, opacity: 1 }}
        transition={isReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 350, damping: 30 }}
        className="relative z-10 w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        {isVideoMode && isYouTube ? (
          <div className="absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center">
            {currentTrack?.thumbnailUrl && (
              <img src={currentTrack.thumbnailUrl} alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-125 pointer-events-none" />
            )}
            <div id="video-nowplaying-anchor" className="absolute inset-0 w-full h-full pointer-events-none" />
            <div
              className="absolute inset-0 z-20 cursor-pointer touch-pan-y"
              aria-label="Video gesture overlay"
              onClick={(e) => { e.stopPropagation(); onTogglePlay() }}
            />
            {isEmbedBlocked && (
              <div data-testid="embed-blocked-message" className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-rose-500/90 text-white text-xs font-semibold shadow-xl backdrop-blur-md flex items-center gap-1.5 pointer-events-none select-none">
                <span>Embed blocked, audio chal raha hai</span>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-full relative overflow-hidden flex items-center justify-center pointer-events-none">
            {currentTrack?.thumbnailUrl && (
              <img src={currentTrack.thumbnailUrl} alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-125" />
            )}
            <TrackArtwork
              key={currentTrack?.id || 'empty'}
              track={currentTrack}
              alt={currentTrack?.title || 'Album Art'}
              iconSize="lg"
              className="relative z-10 max-w-full max-h-full object-contain"
            />
          </div>
        )}
      </motion.div>
    </div>
  )
}
