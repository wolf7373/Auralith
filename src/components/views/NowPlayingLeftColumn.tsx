import type { Track } from '../../types'
import { Seekbar } from '../player/Seekbar'
import { cleanArtistName } from '../../utils/cleanArtist'
import { SleepTimerControl } from '../player/SleepTimerControl'
import { NowPlayingPageControls } from './NowPlayingPageControls'
import { SwipeableMediaCard } from '../ui/SwipeableMediaCard'
import { SwipeHintBanner } from '../ui/SwipeHintBanner'
import { NextInQueueCard } from '../player/NextInQueueCard'
import { Video, VideoOff, Maximize2, Heart } from '../ui'

interface NowPlayingLeftColumnProps {
  currentTrack: Track | null
  prevTrack: Track | null
  nextTrack: Track | null
  isPlaying: boolean
  isLiked: boolean
  isVideoMode: boolean
  isYouTube: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  onToggleLike: () => void
  onToggleVideoMode: () => void
  onOpenQueueTab: () => void
}

export function NowPlayingLeftColumn({
  currentTrack,
  prevTrack,
  nextTrack,
  isPlaying,
  isLiked,
  isVideoMode,
  isYouTube,
  onTogglePlay,
  onNext,
  onPrevious,
  onToggleLike,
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
    <div className="flex flex-col justify-between space-y-4 min-h-0">
      <div className="flex justify-center flex-shrink-0">
        <SwipeHintBanner />
      </div>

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

      {/* Title Row + Action Controls */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-[var(--text-primary)] truncate">
            {currentTrack?.title || 'No Track Playing'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] truncate mt-0.5">
            {currentTrack ? cleanArtistName(currentTrack.artist) : 'Ready to play'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <SleepTimerControl />
          <button
            type="button"
            onClick={onToggleVideoMode}
            className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
          >
            {isVideoMode ? (
              <Video className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            ) : (
              <VideoOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{isVideoMode ? 'Audio' : 'Video'}</span>
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            className="p-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Fullscreen"
            aria-label="Full screen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLike}
            className="p-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] cursor-pointer"
            aria-label="Like track"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isLiked ? 'fill-current text-[var(--color-primary)]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      <div className="w-full">
        <Seekbar />
      </div>

      <NowPlayingPageControls
        isPlaying={isPlaying}
        onTogglePlay={onTogglePlay}
        onNext={onNext}
        onPrevious={onPrevious}
      />

      {/* Next in Queue Card */}
      <NextInQueueCard nextTrack={nextTrack} onOpenQueueTab={onOpenQueueTab} />
    </div>
  )
}
