import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Seekbar } from './Seekbar'
import { EqualizerIndicator } from './EqualizerIndicator'
import { VolumeSlider, Play, Pause, SkipForward, Video, VideoOff, Music, PressScale, motion, AnimatePresence } from '../ui'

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
    if (nextTrack) void playTrack(nextTrack)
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
      className="hidden md:flex h-[88px] px-6 bg-[#0B0B10]/85 backdrop-blur-xl border-t border-white/5 items-center justify-between gap-4 z-40 select-none"
      aria-label="Player Controls"
    >
      {/* Track Info */}
      <div
        onClick={onOpenNowPlaying}
        className="flex items-center gap-3 w-1/4 min-w-[160px] cursor-default"
      >
        <div
          className="w-12 h-12 rounded-full bg-neutral-900 border border-white/10 flex-shrink-0 overflow-hidden flex items-center justify-center animate-[vinyl-spin_16s_linear_infinite]"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          {currentTrack?.thumbnailUrl ? (
            <img src={currentTrack.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Music className="w-5 h-5 text-neutral-500" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#F7F7FA] truncate">
              {currentTrack?.title || 'No Track Selected'}
            </span>
            <EqualizerIndicator />
          </div>
          <p className="text-xs text-[#A1A1B2] truncate">
            {currentTrack?.artist || 'Idle'}
          </p>
        </div>
      </div>

      {/* Main Playback Controls & Seek */}
      <div className="flex-1 flex flex-col items-center gap-1.5 max-w-2xl">
        <div className="flex items-center gap-4">
          <PressScale>
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!currentTrack}
              className="w-11 h-11 rounded-full bg-[#F7F7FA] text-[#0B0B10] flex items-center justify-center cursor-pointer disabled:opacity-40"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isPlaying ? (
                  <motion.div
                    key="pause"
                    initial={{ scale: 0.6, rotate: -20, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.6, rotate: 20, opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Pause className="w-5 h-5 fill-current" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="play"
                    initial={{ scale: 0.6, rotate: 20, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.6, rotate: -20, opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </motion.div>
                )}
              </AnimatePresence>
            </button>
          </PressScale>
          <PressScale>
            <button
              type="button"
              onClick={handleNext}
              className="w-11 h-11 rounded-full flex items-center justify-center text-neutral-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Next track"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </PressScale>
        </div>
        <div className="w-full flex justify-center">
          <Seekbar />
        </div>
      </div>

      {/* Right Controls: Video Toggle & Volume */}
      <div className="flex items-center justify-end gap-3 w-1/4">
        <PressScale>
          <button
            type="button"
            onClick={onToggleVideoMode}
            className="w-11 h-11 flex items-center justify-center text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            aria-label={isVideoMode ? 'Hide Video' : 'Show Video'}
          >
            {isVideoMode ? <Video className="w-5 h-5 text-[#7C5CFF]" /> : <VideoOff className="w-5 h-5" />}
          </button>
        </PressScale>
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
