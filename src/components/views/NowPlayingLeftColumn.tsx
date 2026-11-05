import type { Track } from '../../types'
import { Seekbar } from '../player/Seekbar'
import { cleanArtistName } from '../../utils/cleanArtist'
import { usePlayerStore } from '../../stores/playerStore'
import { NowPlayingMediaBox } from './NowPlayingMediaBox'
import {
  Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Heart,
  Video, VideoOff, Maximize2, Volume2, VolumeX, PressScale,
} from '../ui'

interface NowPlayingLeftColumnProps {
  currentTrack: Track | null
  isPlaying: boolean
  isLiked: boolean
  isVideoMode: boolean
  isYouTube: boolean
  onTogglePlay: () => void
  onNext: () => void
  onToggleLike: () => void
  onToggleVideoMode: () => void
}

export function NowPlayingLeftColumn({
  currentTrack,
  isPlaying,
  isLiked,
  isVideoMode,
  isYouTube,
  onTogglePlay,
  onNext,
  onToggleLike,
  onToggleVideoMode,
}: NowPlayingLeftColumnProps) {
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  const handleFullscreen = () => {
    const container = document.getElementById('yt-player-container')
    if (!container) return
    if (!document.fullscreenElement) void container.requestFullscreen()
    else void document.exitFullscreen()
  }

  return (
    <div className="flex flex-col justify-between space-y-4 min-h-0">
      <NowPlayingMediaBox currentTrack={currentTrack} isVideoMode={isVideoMode} isYouTube={isYouTube} />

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
          <button
            type="button"
            onClick={onToggleVideoMode}
            className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
          >
            {isVideoMode ? <Video className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <VideoOff className="w-3.5 h-3.5" />}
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
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current text-[var(--color-primary)]' : ''}`} />
          </button>
        </div>
      </div>

      <div className="w-full">
        <Seekbar />
      </div>

      {/* Controls & Volume */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div />
        <div className="flex items-center justify-center gap-5">
          <button type="button" disabled className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed">
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed">
            <SkipBack className="w-4 h-4" />
          </button>
          <PressScale>
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!currentTrack}
              className="w-12 h-12 rounded-full bg-[var(--text-primary)] text-[var(--bg-base)] flex items-center justify-center shadow-lg cursor-pointer disabled:opacity-40"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
          </PressScale>
          <PressScale>
            <button type="button" onClick={onNext} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">
              <SkipForward className="w-4 h-4" />
            </button>
          </PressScale>
          <button type="button" disabled className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed">
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Volume */}
        <div className="flex items-center justify-end gap-2 pr-1">
          <button type="button" onClick={toggleMute} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-20 h-1 accent-[var(--color-primary)] cursor-pointer"
            aria-label="Volume"
          />
        </div>
      </div>
    </div>
  )
}
