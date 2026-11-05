import type { RefObject } from 'react'
import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'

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
  return (
    <div className="p-3 flex-shrink-0">
      <div
        id="video-dock-anchor"
        ref={anchorRef}
        data-testid="dock-anchor"
        className="w-full aspect-video rounded-2xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center relative shadow-lg"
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
        ) : null}
      </div>
    </div>
  )
}

