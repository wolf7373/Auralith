import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'

interface NowPlayingMediaBoxProps {
  currentTrack: Track | null
  isVideoMode: boolean
  isYouTube: boolean
}

export function NowPlayingMediaBox({
  currentTrack,
  isVideoMode,
  isYouTube,
}: NowPlayingMediaBoxProps) {
  return (
    <div className="w-full aspect-video max-h-[calc(100dvh-260px)] mx-auto rounded-3xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] shadow-2xl relative flex items-center justify-center">
      {isVideoMode && isYouTube ? (
        <div id="video-nowplaying-anchor" className="w-full h-full relative" />
      ) : (
        <div className="w-full h-full relative overflow-hidden flex items-center justify-center">
          {currentTrack?.thumbnailUrl && (
            <img
              src={currentTrack.thumbnailUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-125 pointer-events-none"
            />
          )}
          <TrackArtwork
            key={currentTrack?.id || 'empty'}
            track={currentTrack}
            alt={currentTrack?.title || 'Album Art'}
            iconSize="lg"
            className="relative z-10 max-w-full max-h-full object-contain"
          />
        </div>
      )}
    </div>
  )
}

