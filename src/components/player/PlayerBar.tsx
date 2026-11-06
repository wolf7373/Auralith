import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useUIStore } from '../../stores/uiStore'
import { Seekbar } from './Seekbar'
import { TrackSnippet } from './TrackSnippet'
import { PlayerBarControls } from './PlayerBarControls'
import { PlayerBarRightControls } from './PlayerBarRightControls'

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
  const currentTime = usePlayerStore((s) => s.currentTime)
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
    const nextTrack = useQueueStore.getState().next(true)
    if (nextTrack) void playTrack(nextTrack)
  }

  const handlePrevious = () => {
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) {
      void playTrack(res.track)
    }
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
      <TrackSnippet onOpenNowPlaying={onOpenNowPlaying} />

      {/* Center Column: Controls & Seekbar */}
      <div className="flex flex-col items-center gap-1.5 w-[560px]">
        <PlayerBarControls
          onNext={handleNext}
          onPrevious={handlePrevious}
          onTogglePlay={handleTogglePlay}
        />
        <div className="w-full flex justify-center">
          <Seekbar />
        </div>
      </div>

      {/* Right Column: Volume, Sleep, Queue, Video, Fullscreen */}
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
