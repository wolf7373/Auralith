import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { SeekSlider } from './SeekSlider'
import { EqualizerIndicator } from './EqualizerIndicator'
import { VolumeSlider, Play, Pause, SkipForward, Video, VideoOff, Music } from '../ui'

interface PlayerBarProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
  onOpenNowPlaying?: () => void
}

export function PlayerBar({
  isVideoMode,
  onToggleVideoMode,
  onOpenNowPlaying,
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

  const handleNext = () => {
    const nextTrack = useQueueStore.getState().next()
    if (nextTrack) {
      void playTrack(nextTrack)
    }
  }

  const handleTogglePlay = () => {
    if (isPlaying) {
      pause()
    } else {
      void play()
    }
  }

  return (
    <footer
      className="h-[88px] px-4 md:px-6 bg-neutral-950/80 backdrop-blur-xl border-t border-white/5 flex items-center justify-between gap-4 z-40 select-none"
      aria-label="Player Controls"
    >
      {/* Track Info (Clickable on mobile to open drawer) */}
      <div
        onClick={onOpenNowPlaying}
        className="flex items-center gap-3 w-1/4 min-w-[160px] cursor-pointer md:cursor-default"
      >
        <div className="w-12 h-12 rounded-lg bg-neutral-900 border border-white/10 flex-shrink-0 overflow-hidden flex items-center justify-center">
          {currentTrack?.thumbnailUrl ? (
            <img src={currentTrack.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Music className="w-5 h-5 text-neutral-500" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-white truncate">
              {currentTrack?.title || 'No Track Selected'}
            </span>
            <EqualizerIndicator />
          </div>
          <p className="text-xs text-neutral-400 truncate">
            {currentTrack?.artist || 'Idle'}
          </p>
        </div>
      </div>

      {/* Main Playback Controls & Seek */}
      <div className="flex-1 flex flex-col items-center gap-1.5 max-w-2xl">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={!currentTrack}
            className="w-11 h-11 rounded-full bg-white text-neutral-950 flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:hover:scale-100"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="w-11 h-11 rounded-full flex items-center justify-center text-neutral-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
        <div className="w-full hidden md:flex justify-center">
          <SeekSlider />
        </div>
      </div>

      {/* Right Controls: Video Toggle & Volume */}
      <div className="hidden md:flex items-center justify-end gap-3 w-1/4">
        <button
          type="button"
          onClick={onToggleVideoMode}
          className="w-11 h-11 flex items-center justify-center text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          aria-label={isVideoMode ? 'Hide Video' : 'Show Video'}
          title={isVideoMode ? 'Switch to Audio Art' : 'Switch to Video'}
        >
          {isVideoMode ? <Video className="w-5 h-5 text-emerald-400" /> : <VideoOff className="w-5 h-5" />}
        </button>
        <VolumeSlider
          volume={volume}
          isMuted={isMuted}
          onVolumeChange={setVolume}
          onToggleMute={toggleMute}
        />
      </div>
    </footer>
  )
}

