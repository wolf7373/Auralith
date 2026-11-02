import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { SeekSlider } from './SeekSlider'
import { EqualizerIndicator } from './EqualizerIndicator'
import { Drawer, Play, Pause, SkipForward, Music, Video, VideoOff, AlertCircle } from '../ui'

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

        {/* Large Artwork with Ambient Glow */}
        <div className="relative w-64 h-64 rounded-2xl overflow-hidden bg-neutral-900 border border-white/10 shadow-2xl flex items-center justify-center flex-shrink-0">
          {currentTrack?.thumbnailUrl ? (
            <img src={currentTrack.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Music className="w-10 h-10" />
            </div>
          )}
          <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md">
            <EqualizerIndicator />
          </div>
        </div>

        {/* Track Metadata */}
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white line-clamp-1">
            {currentTrack?.title || 'No Track Playing'}
          </h2>
          <p className="text-sm text-neutral-400">
            {currentTrack?.artist || 'Select a song to start'}
          </p>
        </div>

        {/* Seek Slider */}
        <div className="w-full">
          <SeekSlider />
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={onToggleVideoMode}
            className="w-12 h-12 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center cursor-pointer"
            aria-label="Toggle Video Mode"
          >
            {isVideoMode ? <Video className="w-5 h-5 text-emerald-400" /> : <VideoOff className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => (isPlaying ? pause() : void play())}
            disabled={!currentTrack}
            className="w-16 h-16 rounded-full bg-white text-neutral-950 flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="w-12 h-12 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
      </div>
    </Drawer>
  )
}

