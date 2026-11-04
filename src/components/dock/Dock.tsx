import { useRef, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useRepositionVideo } from '../../hooks/useRepositionVideo'
import { Queue } from '../player/Queue'
import { LyricsView } from '../player/LyricsView'
import { TrackArtwork } from '../player/TrackArtwork'
import { DockHeader } from './DockHeader'
import { DockStatusRow } from './DockStatusRow'
import { DockPasteModal } from './DockPasteModal'

interface DockProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function Dock({ isVideoMode, onToggleVideoMode }: DockProps) {
  const [dockTab, setDockTab] = useState<'upnext' | 'lyrics'>('upnext')
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)

  const {
    currentTrack,
    tryNextVideoMatch,
    setAudioOnlyForCurrentTrack,
    resetCurrentTrackVideoOverride,
    setCustomVideoOverride,
  } = usePlayerStore()

  const isYouTube = currentTrack?.sourceType === 'youtube'
  useRepositionVideo(anchorRef, isVideoMode && isYouTube)

  const headerStatus = !currentTrack
    ? 'NOTHING PLAYING'
    : isVideoMode
      ? 'VIDEO ACTIVE'
      : 'NOW PLAYING'

  return (
    <aside
      className="w-80 h-full flex flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] min-h-0 select-none flex-shrink-0"
      aria-label="Player Dock"
    >
      <DockHeader
        headerStatus={headerStatus}
        isVideoMode={isVideoMode}
        onToggleVideoMode={onToggleVideoMode}
      />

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
        <DockStatusRow
          currentTrack={currentTrack}
          onTryNextMatch={() => void tryNextVideoMatch()}
          onPasteLink={() => setIsPasteModalOpen(true)}
          onAudioOnly={() => void setAudioOnlyForCurrentTrack()}
          onResetAuto={() => void resetCurrentTrackVideoOverride()}
        />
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

      <DockPasteModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onConfirm={(videoId) => setCustomVideoOverride(videoId)}
      />
    </aside>
  )
}
