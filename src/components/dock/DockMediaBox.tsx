import type { RefObject } from 'react'
import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'
import { usePlayerStore } from '../../stores/playerStore'

interface DockMediaBoxProps {
  anchorRef: RefObject<HTMLDivElement | null>
  isVideoMode: boolean
  isYouTube: boolean
  currentTrack: Track | null
}

export function DockMediaBox({
  anchorRef,
  isVideoMode,
  isYouTube,
  currentTrack,
}: DockMediaBoxProps) {
  const errorMessage = usePlayerStore((s) => s.errorMessage)
  const isEmbedBlocked = Boolean(errorMessage && /101|150|embed/i.test(errorMessage))

  return (
    <div className="p-2.5 flex-shrink-0">
      <div
        id="video-dock-anchor"
        ref={anchorRef}
        data-testid="dock-anchor"
        className={`rounded-2xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center relative shadow-[0_24px_60px_-30px_var(--aura-1)] ${
          isVideoMode && isYouTube ? 'w-full aspect-video max-h-[132px] mx-auto' : 'w-full h-32'
        }`}
      >
        {!isVideoMode || !isYouTube ? (
          <div className="w-full h-full relative overflow-hidden flex items-center justify-center">
            {currentTrack?.thumbnailUrl && (
              <img
                src={currentTrack.thumbnailUrl}
                alt=""
                className="absolute inset-0 w-full h-full object-cover blur-xl opacity-40 scale-125 pointer-events-none"
              />
            )}
            <TrackArtwork
              key={currentTrack?.id || 'empty'}
              track={currentTrack}
              alt={currentTrack?.title || 'Album Art'}
              iconSize="lg"
              className="relative z-10 max-w-full max-h-full object-contain"
            />
            {!currentTrack && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[var(--bg-base)]/80 backdrop-blur-sm z-20">
                <span className="text-xs font-semibold text-[var(--text-primary)]">No Track Playing</span>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1">Select a song to start listening</span>
              </div>
            )}
          </div>
        ) : isEmbedBlocked ? (
          <div data-testid="dock-embed-blocked" className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center bg-[var(--bg-base)]/90 backdrop-blur-sm z-30 pointer-events-none select-none">
            <span className="text-xs font-semibold text-[var(--color-danger)]">Embed blocked, audio chal raha hai</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

