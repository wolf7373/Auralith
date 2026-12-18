import type { Track } from '../../types'
import { Seekbar } from '../player/Seekbar'
import { SleepTimerControl } from '../player/SleepTimerControl'
import { ShareTrackButton } from '../player/ShareTrackButton'
import { NowPlayingStageToggle } from '../player/NowPlayingStageToggle'
import { NowPlayingTitleRow } from '../player/NowPlayingTitleRow'
import { NowPlayingPageControls } from './NowPlayingPageControls'
import { SwipeableMediaCard } from '../ui/SwipeableMediaCard'
import { MonolithCard } from '../player/MonolithCard'
import { SwipeHintBanner } from '../ui/SwipeHintBanner'
import { NextInQueueCard } from '../player/NextInQueueCard'
import { Maximize2 } from '../ui'

interface NowPlayingLeftColumnProps {
  currentTrack: Track | null
  prevTrack: Track | null
  nextTrack: Track | null
  isPlaying: boolean
  isVideoMode: boolean
  isYouTube: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  onToggleVideoMode: () => void
  onOpenQueueTab: () => void
}

export function NowPlayingLeftColumn({
  currentTrack,
  prevTrack,
  nextTrack,
  isPlaying,
  isVideoMode,
  isYouTube,
  onTogglePlay,
  onNext,
  onPrevious,
  onToggleVideoMode,
  onOpenQueueTab,
}: NowPlayingLeftColumnProps) {
  const handleFullscreen = () => {
    const container = document.getElementById('yt-player-container')
    if (!container) return
    if (!document.fullscreenElement) void container.requestFullscreen()
    else void document.exitFullscreen()
  }

  return (
    <div className="flex flex-col justify-between gap-2.5 min-h-0">
      <div className="flex items-center justify-between gap-3 flex-shrink-0">
        <NowPlayingStageToggle
          isVideoMode={isVideoMode}
          isYouTube={isYouTube}
          onSelect={(mode) => (mode === 'video') !== isVideoMode && onToggleVideoMode()}
        />
        <div className="flex items-center gap-1">
          <SleepTimerControl />
          <ShareTrackButton track={currentTrack} compact />
          <button
            type="button"
            onClick={handleFullscreen}
            className="w-11 h-11 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
            title="Fullscreen"
            aria-label="Full screen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex justify-center flex-shrink-0 empty:hidden">
        <SwipeHintBanner />
      </div>

      {isVideoMode && isYouTube ? (
        <SwipeableMediaCard
          currentTrack={currentTrack}
          prevTrack={prevTrack}
          nextTrack={nextTrack}
          isVideoMode={isVideoMode}
          isYouTube={isYouTube}
          onNext={onNext}
          onPrevious={onPrevious}
          onTogglePlay={onTogglePlay}
        />
      ) : (
        <MonolithCard
          track={currentTrack}
          isPlaying={isPlaying}
          hasPrev={Boolean(prevTrack)}
          hasNext={Boolean(nextTrack)}
          onNext={onNext}
          onPrevious={onPrevious}
          onTogglePlay={onTogglePlay}
          className="w-[clamp(200px,32dvh,340px)]"
        />
      )}

      <NowPlayingTitleRow track={currentTrack} size="md" />

      <div className="w-full">
        <Seekbar />
      </div>

      <NowPlayingPageControls isPlaying={isPlaying} onTogglePlay={onTogglePlay} onNext={onNext} onPrevious={onPrevious} />

      <NextInQueueCard nextTrack={nextTrack} onOpenQueueTab={onOpenQueueTab} />
    </div>
  )
}
