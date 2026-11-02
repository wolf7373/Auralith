import { useRef } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useRepositionVideo } from '../../hooks/useRepositionVideo'
import { Video, VideoOff, Music } from '../ui'

interface DockProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function Dock({ isVideoMode, onToggleVideoMode }: DockProps) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isYouTube = currentTrack?.sourceType === 'youtube'

  // Reposition the external #yt-player-container inside this anchor whenever visible
  useRepositionVideo(anchorRef, isVideoMode && isYouTube)

  return (
    <aside
      className="w-80 h-full flex flex-col border-l border-white/5 bg-neutral-950/70 backdrop-blur-md min-h-0 select-none"
      aria-label="Player Dock & Lyrics"
    >
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/5 flex-shrink-0">
        <span className="font-semibold text-sm text-neutral-200">
          {isVideoMode ? 'Video Player' : 'Audio Mode'}
        </span>
        <button
          type="button"
          onClick={onToggleVideoMode}
          className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-xs text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
          aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
        >
          {isVideoMode ? <VideoOff className="w-4 h-4 text-emerald-400" /> : <Video className="w-4 h-4" />}
          <span>{isVideoMode ? 'Audio Art' : 'Video'}</span>
        </button>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 overflow-y-auto min-h-0">
        {/* Video Dock Anchor or Audio Art */}
        <div
          id="video-dock-anchor"
          ref={anchorRef}
          data-testid="dock-anchor"
          className="w-full aspect-video rounded-lg overflow-hidden bg-neutral-900 border border-white/10 flex items-center justify-center relative flex-shrink-0"
        >
          {!isVideoMode || !isYouTube ? (
            <div className="flex flex-col items-center justify-center gap-2 text-neutral-400 p-4 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Music className="w-6 h-6" />
              </div>
              <span className="text-xs font-medium text-neutral-300">
                {currentTrack?.title || 'No Track Playing'}
              </span>
              <span className="text-[11px] text-neutral-400">
                {currentTrack?.artist || 'Select a track to start listening'}
              </span>
            </div>
          ) : null}
        </div>

        {/* Lyrics Placeholder (Phase 5) */}
        <div className="flex-1 rounded-lg border border-dashed border-white/10 bg-white/[0.02] p-4 flex flex-col items-center justify-center text-center gap-2">
          <span className="text-xs uppercase tracking-wider text-neutral-400 font-semibold">
            Synchronized Lyrics
          </span>
          <p className="text-xs text-neutral-400 max-w-[200px]">
            LRC timestamp sync coming in Phase 5.
          </p>
        </div>
      </div>
    </aside>
  )
}

