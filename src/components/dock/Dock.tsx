import { useRef, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useRepositionVideo } from '../../hooks/useRepositionVideo'
import { Video, VideoOff, Dropdown } from '../ui'
import { Queue } from '../player/Queue'
import { LyricsView } from '../player/LyricsView'
import { TrackArtwork } from '../player/TrackArtwork'

interface DockProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function Dock({ isVideoMode, onToggleVideoMode }: DockProps) {
  const [dockTab, setDockTab] = useState<'upnext' | 'lyrics'>('upnext')
  const anchorRef = useRef<HTMLDivElement>(null)
  const {
    currentTrack,
    tryNextVideoMatch,
    setAudioOnlyForCurrentTrack,
    resetCurrentTrackVideoOverride,
  } = usePlayerStore()
  const isYouTube = currentTrack?.sourceType === 'youtube'

  useRepositionVideo(anchorRef, isVideoMode && isYouTube)

  const menuItems = [
    { key: 'next', label: 'Try next match', onClick: () => void tryNextVideoMatch() },
    { key: 'audio', label: 'Use audio only', onClick: () => void setAudioOnlyForCurrentTrack() },
    { key: 'reset', label: 'Reset to auto', onClick: () => void resetCurrentTrackVideoOverride() },
  ]

  const headerStatus = !currentTrack ? 'NOTHING PLAYING' : isVideoMode ? 'VIDEO ACTIVE' : 'NOW PLAYING'

  return (
    <aside
      className="w-80 h-full flex flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] min-h-0 select-none flex-shrink-0"
      aria-label="Player Dock"
    >
      {/* Top Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] flex-shrink-0">
        <span className="font-semibold text-xs tracking-wider uppercase text-[var(--text-secondary)]">
          {headerStatus}
        </span>
        <button
          type="button"
          onClick={onToggleVideoMode}
          className="min-h-[36px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
          aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
        >
          {isVideoMode ? <Video className="w-3.5 h-3.5 text-[var(--color-primary)]" /> : <VideoOff className="w-3.5 h-3.5" />}
          <span>{isVideoMode ? 'Audio Art' : 'Video'}</span>
        </button>
      </div>

      {/* Media Box: Rounded-square video anchor or album art */}
      <div className="p-4 flex-shrink-0">
        <div
          id="video-dock-anchor"
          ref={anchorRef}
          data-testid="dock-anchor"
          className={`w-full ${
            isVideoMode && isYouTube ? 'aspect-video' : 'aspect-square'
          } rounded-2xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center relative shadow-lg`}
        >
          {!isVideoMode || !isYouTube ? (
            <div className="w-full h-full flex flex-col items-center justify-center relative">
              <TrackArtwork
                key={currentTrack?.id || 'empty'}
                track={currentTrack}
                alt={currentTrack?.title || 'Album Art'}
                iconSize="lg"
                className="rounded-2xl"
              />
              {!currentTrack && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[var(--bg-base)]/80 backdrop-blur-sm">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    No Track Playing
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)] mt-1">
                    Select a song to start listening
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {currentTrack && isYouTube && (
        <div className="px-4 pb-2 flex items-center justify-between text-[11px] flex-shrink-0">
          <span
            data-testid="dock-playback-chip"
            className={`px-2 py-0.5 rounded-full font-medium border ${
              currentTrack.resolvedFrom !== 'official'
                ? 'bg-white/5 text-[var(--text-secondary)] border-white/10'
                : currentTrack.dockTier === 'B'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {currentTrack.resolvedFrom !== 'official'
              ? 'Audio only'
              : currentTrack.dockTier === 'B'
                ? 'Official video (unverified)'
                : 'Official video'}
          </span>
          <Dropdown items={menuItems}>
            <button type="button" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline cursor-pointer">
              Wrong video?
            </button>
          </Dropdown>
        </div>
      )}

      {/* Dock Subtabs: Up next / Lyrics */}
      <div className="px-4 pb-2 flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setDockTab('upnext')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-center ${
            dockTab === 'upnext'
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] font-semibold'
              : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
          }`}
        >
          Up next
        </button>
        <button
          type="button"
          onClick={() => setDockTab('lyrics')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-center ${
            dockTab === 'lyrics'
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] font-semibold'
              : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
          }`}
        >
          Lyrics
        </button>
      </div>

      {/* Dock Tab Content */}
      <div className="flex-1 overflow-y-auto min-h-0 border-t border-[var(--border-subtle)]">
        {dockTab === 'upnext' ? <Queue /> : <LyricsView />}
      </div>
    </aside>
  )
}
