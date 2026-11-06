import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Pause, SkipForward, SkipBack, PressScale } from '../ui'
import { TrackArtwork } from './TrackArtwork'

interface MiniPlayerProps {
  onOpenNowPlaying?: () => void
  isDrawerOpen?: boolean
}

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

  const handlePrevious = (e: React.MouseEvent) => {
    e.stopPropagation()
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) {
      void playTrack(res.track)
    }
  }

  if (!currentTrack || isDrawerOpen) return null

  return (
    <div
      onClick={onOpenNowPlaying}
      className="md:hidden relative h-14 bg-[var(--bg-surface)]/90 backdrop-blur-xl border-t border-[var(--border-subtle)] px-4 flex items-center justify-between gap-3 cursor-pointer select-none z-30"
      aria-label="Mobile Mini Player"
    >
      {/* Top accent seek line indicator */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--border-subtle)]">
        <div
          className="h-full bg-[var(--color-primary)] transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Track Info */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div
          className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex-shrink-0 overflow-hidden flex items-center justify-center animate-[vinyl-spin_16s_linear_infinite]"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          <TrackArtwork
            key={currentTrack?.id || 'empty'}
            track={currentTrack}
            alt={currentTrack?.title}
            iconSize="sm"
            className="rounded-full"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
            {currentTrack?.title || 'No Track Selected'}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">
            {currentTrack?.artist || 'Idle'}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <PressScale>
          <button
            type="button"
            onClick={handlePrevious}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Previous Track"
          >
            <SkipBack className="w-4 h-4" />
          </button>
        </PressScale>
        <PressScale>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--accent-glow-subtle)] transition-colors"
            aria-label={isPlaying ? 'MiniPlayer Pause' : 'MiniPlayer Play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        </PressScale>
        <PressScale>
          <button
            type="button"
            onClick={handleNext}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Next Track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </PressScale>
      </div>
    </div>
  )
}
