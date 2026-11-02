import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Seekbar } from './Seekbar'
import { EqualizerIndicator } from './EqualizerIndicator'
import { Drawer, Play, Pause, SkipForward, Music, Video, VideoOff, AlertCircle, motion, PressScale } from '../ui'

interface NowPlayingDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function NowPlayingDrawer({
  open,
  onOpenChange,
  isVideoMode,
  onToggleVideoMode,
}: NowPlayingDrawerProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const handleNext = () => {
    const nextTrack = useQueueStore.getState().next()
    if (nextTrack) void playTrack(nextTrack)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className="flex flex-col items-center justify-between min-h-[70vh] p-4 text-center max-w-sm mx-auto select-none space-y-6">
        {/* Mobile background notice from SPEC.md */}
        <div className="w-full p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-[11px] text-amber-300/90 text-left">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>Chrome/Safari lock par ruk sakta hai. Background ke liye Firefox/Brave use karo.</span>
        </div>

        {/* Large Artwork with Zoom-in & Vinyl-style slow spin */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="relative w-64 h-64 rounded-full overflow-hidden bg-neutral-900 border-2 border-white/10 shadow-2xl flex items-center justify-center flex-shrink-0 animate-[vinyl-spin_24s_linear_infinite]"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          {currentTrack?.thumbnailUrl ? (
            <img src={currentTrack.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[#7C5CFF]/10 border border-[#7C5CFF]/20 flex items-center justify-center text-[#7C5CFF]">
              <Music className="w-10 h-10" />
            </div>
          )}
          <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md">
            <EqualizerIndicator />
          </div>
        </motion.div>

        {/* Track Metadata */}
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white line-clamp-1">
            {currentTrack?.title || 'No Track Playing'}
          </h2>
          <p className="text-sm text-neutral-400">
            {currentTrack?.artist || 'Select a song to start'}
          </p>
        </div>

        {/* Seekbar */}
        <div className="w-full">
          <Seekbar />
        </div>

        {/* Controls with PressScale */}
        <div className="flex items-center justify-center gap-6">
          <PressScale>
            <button
              type="button"
              onClick={onToggleVideoMode}
              className="w-12 h-12 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center cursor-pointer"
              aria-label="Toggle Video Mode"
            >
              {isVideoMode ? <Video className="w-5 h-5 text-[#7C5CFF]" /> : <VideoOff className="w-5 h-5" />}
            </button>
          </PressScale>
          <PressScale>
            <button
              type="button"
              onClick={() => (isPlaying ? pause() : void play())}
              disabled={!currentTrack}
              className="w-16 h-16 rounded-full bg-white text-neutral-950 flex items-center justify-center shadow-lg cursor-pointer"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
            </button>
          </PressScale>
          <PressScale>
            <button
              type="button"
              onClick={handleNext}
              className="w-12 h-12 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center cursor-pointer"
              aria-label="Next track"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </PressScale>
        </div>
      </div>
    </Drawer>
  )
}
