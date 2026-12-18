import { useEffect } from 'react'
import type { Track } from '../../types'
import { Seekbar } from '../player/Seekbar'
import { TrackArtwork } from '../player/TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { LyricsView } from '../player/LyricsView'
import { Play, Pause, SkipForward, SkipBack, Heart, Minimize2, ArrowLeft } from '../ui'

interface NowPlayingLyricsFocusViewProps {
  currentTrack: Track | null
  isPlaying: boolean
  isLiked: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  onToggleLike: () => void
  onExitFocus: () => void
}

export function NowPlayingLyricsFocusView({
  currentTrack,
  isPlaying,
  isLiked,
  onTogglePlay,
  onNext,
  onPrevious,
  onToggleLike,
  onExitFocus,
}: NowPlayingLyricsFocusViewProps) {
  // Listen for Esc key to exit focus mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onExitFocus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onExitFocus])

  return (
    <div className="h-full flex flex-col max-w-5xl mx-auto w-full min-h-0 select-none px-4 py-3 space-y-3">
      {/* Top bar: Back/Minimize + Small track badge */}
      <div className="flex items-center justify-between flex-shrink-0">
        <button
          type="button"
          onClick={onExitFocus}
          className="flex items-center gap-2 h-9 px-4 rounded-full glass hover:border-[var(--border-hover)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer transition-colors"
          title="Exit focus mode (Esc)"
          aria-label="Exit focus mode"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Back</span>
        </button>

        {currentTrack && (
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full glass max-w-[60%]">
            <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 bg-[var(--bg-glass)]">
              <TrackArtwork
                track={currentTrack}
                alt={currentTrack.title}
                iconSize="sm"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-[var(--text-primary)] truncate">{currentTrack.title}</p>
              <p className="text-[10px] text-[var(--text-secondary)] truncate">{cleanArtistName(currentTrack.artist)}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onExitFocus}
          className="w-9 h-9 flex items-center justify-center rounded-full glass hover:border-[var(--border-hover)] text-[var(--text-primary)] cursor-pointer transition-colors"
          title="Exit focus mode"
          aria-label="Exit focus mode"
        >
          <Minimize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Full-Width Lyrics Center */}
      <div className="flex-1 min-h-0 w-full overflow-hidden flex flex-col">
        <LyricsView
          showHeader={false}
          variant="spotify"
          onToggleFocus={onExitFocus}
          isFocusMode={true}
        />
      </div>

      {/* Bottom Minimal Controls Bar */}
      <div className="flex-shrink-0 max-w-xl mx-auto w-full space-y-2 pt-1 pb-2">
        <Seekbar />
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={onToggleLike}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            aria-label="Like track"
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-[var(--color-primary)]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onPrevious}
            disabled={!currentTrack}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            aria-label="Previous track"
          >
            <SkipBack className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!currentTrack}
            className="w-12 h-12 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[0_0_26px_-6px_var(--aura-1)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
