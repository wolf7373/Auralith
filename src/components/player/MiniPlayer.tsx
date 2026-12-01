import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Pause, SkipForward, PressScale } from '../ui'
import { TrackArtwork } from './TrackArtwork'
import { LikeButton } from './LikeButton'
import { cleanArtistName } from '../../utils/cleanArtist'

interface MiniPlayerProps {
  onOpenNowPlaying?: () => void
  isDrawerOpen?: boolean
}

/** Mobile floating mini player (UI v2): a glass pill over the aura, glowing progress line, cover, title, like, Chalk play, next. */
export function MiniPlayer({ onOpenNowPlaying, isDrawerOpen }: MiniPlayerProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isPlaying) {
      pause()
    } else {
      void play()
    }
  }

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation()
    const nextTrack = useQueueStore.getState().next(true)
    if (nextTrack) void playTrack(nextTrack)
  }

  if (!currentTrack || isDrawerOpen) return null

  return (
    <div className="md:hidden px-3 pb-2 pt-1">
      <div
        onClick={onOpenNowPlaying}
        className="relative h-16 rounded-[22px] bg-[var(--bg-glass-strong)] backdrop-blur-xl border border-[var(--border-subtle)] shadow-[0_18px_40px_-18px_var(--aura-1)] pl-2 pr-1.5 flex items-center justify-between gap-2 cursor-pointer select-none overflow-hidden z-30"
        aria-label="Mobile Mini Player"
      >
        {/* Glowing progress line along the bottom edge */}
        <div className="absolute bottom-0 left-4 right-4 h-[2px] rounded-full bg-[var(--border-subtle)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--aura-2)] to-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)] transition-[width] duration-150"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-11 h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex-shrink-0 overflow-hidden flex items-center justify-center">
            <TrackArtwork key={currentTrack.id} track={currentTrack} alt={currentTrack.title} iconSize="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{currentTrack.title}</p>
            <p className="text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(currentTrack.artist)}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center flex-shrink-0">
          <LikeButton track={currentTrack} className="w-10 h-10" />
          <PressScale>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="w-11 h-11 rounded-full bg-[var(--text-primary)] flex items-center justify-center text-[var(--on-accent)] shadow-[0_0_22px_-4px_var(--aura-1)] hover:brightness-110 transition"
              aria-label={isPlaying ? 'MiniPlayer Pause' : 'MiniPlayer Play'}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
          </PressScale>
          <PressScale>
            <button
              type="button"
              onClick={handleNext}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--color-primary-soft)] transition-colors"
              aria-label="Next Track"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
          </PressScale>
        </div>
      </div>
    </div>
  )
}
