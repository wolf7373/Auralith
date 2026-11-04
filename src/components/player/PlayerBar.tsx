import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useUIStore } from '../../stores/uiStore'
import { Seekbar } from './Seekbar'
import { TrackSnippet } from './TrackSnippet'
import { PlayerBarRightControls } from './PlayerBarRightControls'
import { Play, Pause, SkipForward, SkipBack, PressScale } from '../ui'

interface PlayerBarProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
  onOpenNowPlaying?: () => void
  onToggleQueue?: () => void
}

export function PlayerBar({
  isVideoMode,
  onToggleVideoMode,
  onOpenNowPlaying,
  onToggleQueue,
}: PlayerBarProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const isQueueOpen = useUIStore((s) => s.isQueueOpen)
  const setIsQueueOpen = useUIStore((s) => s.setIsQueueOpen)

  const handleNext = () => {
    const nextTrack = useQueueStore.getState().next()
    if (nextTrack) void playTrack(nextTrack)
  }

  const handleTogglePlay = () => {
    if (isPlaying) {
      pause()
    } else {
      void play()
    }
  }

  if (!currentTrack) return null

  return (
    <footer
      className="hidden md:grid grid-cols-[1fr_auto_1fr] h-[88px] px-6 bg-[var(--bg-base)]/90 backdrop-blur-xl border-t border-[var(--border-subtle)] items-center gap-4 z-40 select-none"
      aria-label="Player Controls"
    >
      {/* Left Column: Track snippet */}
      <TrackSnippet onOpenNowPlaying={onOpenNowPlaying} />

      {/* Center Column: Perfectly centered controls & seekbar */}
      <div className="flex flex-col items-center gap-1.5 w-[560px]">
        <div className="flex items-center gap-5">
          {/* Previous (Phase 5) */}
          <button
            type="button"
            disabled
            className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed"
            title="Previous track (Phase 5)"
            aria-label="Previous track (Phase 5)"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          {/* Big White Circular Play/Pause button with subtle pink glow */}
          <PressScale>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!currentTrack}
              className="w-12 h-12 min-h-[44px] min-w-[44px] rounded-full bg-[var(--text-primary)] text-[var(--bg-base)] flex items-center justify-center cursor-pointer disabled:opacity-40 shadow-[0_0_16px_rgba(255,92,138,0.35)] transition-all"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>
          </PressScale>

          {/* Next Button */}
          <PressScale>
            <button
              type="button"
              onClick={handleNext}
              className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Next track"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </PressScale>
        </div>

        {/* Seekbar row */}
        <div className="w-full flex justify-center">
          <Seekbar />
        </div>
      </div>

      {/* Right Column: Volume, Queue, Video, Fullscreen */}
      <PlayerBarRightControls
        volume={volume}
        isMuted={isMuted}
        isVideoMode={isVideoMode}
        isQueueOpen={isQueueOpen}
        onVolumeChange={setVolume}
        onToggleMute={toggleMute}
        onToggleVideoMode={onToggleVideoMode}
        onToggleQueue={() => (onToggleQueue ? onToggleQueue() : setIsQueueOpen(!isQueueOpen))}
      />
    </footer>
  )
}
