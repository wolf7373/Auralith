import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useUIStore } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { Queue } from '../player/Queue'
import { DockHeader } from './DockHeader'
import { DockStatusRow } from './DockStatusRow'
import { DockPasteModal } from './DockPasteModal'
import { DockMediaBox } from './DockMediaBox'

const LyricsView = lazy(() => import('../player/LyricsView').then((m) => ({ default: m.LyricsView })))

interface DockProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function Dock({ isVideoMode, onToggleVideoMode }: DockProps) {
  const [dockTab, setDockTab] = useState<'upnext' | 'lyrics'>('upnext')
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  const isQueueOpen = useUIStore((s) => s.isQueueOpen)
  const setIsQueueOpen = useUIStore((s) => s.setIsQueueOpen)
  const prevOpenRef = useRef(isQueueOpen)

  useEffect(() => {
    const el = asideRef.current
    if (el) el.inert = !isQueueOpen
    if (!prevOpenRef.current && isQueueOpen) {
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-testid="close-dock-button"]')?.focus()
      })
    }
    prevOpenRef.current = isQueueOpen
  }, [isQueueOpen])

  const handleClosePanel = () => {
    setIsQueueOpen(false)
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-testid="toggle-queue-button"]')?.focus()
    })
  }

  const {
    currentTrack,
    tryNextVideoMatch,
    setAudioOnlyForCurrentTrack,
    resetCurrentTrackVideoOverride,
    setCustomVideoOverride,
  } = usePlayerStore()

  const isYouTube = currentTrack?.sourceType === 'youtube'

  const handleFullscreen = () => {
    const container = document.getElementById('yt-player-container')
    if (!container) return
    if (!document.fullscreenElement) void container.requestFullscreen()
    else void document.exitFullscreen()
  }

  const headerStatus = !currentTrack ? 'NOTHING PLAYING' : isVideoMode ? 'VIDEO ACTIVE' : 'NOW PLAYING'

  return (
    <aside
      ref={asideRef}
      aria-hidden={!isQueueOpen}
      className={`h-full flex flex-col bg-[var(--bg-glass)] backdrop-blur-xl min-h-0 select-none flex-shrink-0 overflow-hidden transition-[width,opacity] duration-200 ${
        isQueueOpen ? 'w-[340px] opacity-100 border-l border-[var(--border-subtle)]' : 'w-0 opacity-0 border-l-0 pointer-events-none'
      }`}
      aria-label="Player Dock"
    >
      <DockHeader
        headerStatus={headerStatus}
        isVideoMode={isVideoMode}
        onToggleVideoMode={onToggleVideoMode}
        onFullscreen={handleFullscreen}
        onOpenFullVideo={() => navigateTo('now-playing')}
        onClosePanel={handleClosePanel}
      />

      <DockMediaBox
        anchorRef={anchorRef}
        isVideoMode={isVideoMode}
        isYouTube={isYouTube}
        currentTrack={currentTrack}
      />

      {currentTrack && isYouTube && (
        <DockStatusRow
          currentTrack={currentTrack}
          onTryNextMatch={() => void tryNextVideoMatch()}
          onPasteLink={() => setIsPasteModalOpen(true)}
          onAudioOnly={() => void setAudioOnlyForCurrentTrack()}
          onResetAuto={() => void resetCurrentTrackVideoOverride()}
        />
      )}

      {/* Subtabs: Up next / Lyrics */}
      <div role="group" aria-label="Dock panel" className="mx-3 mb-2 p-1 rounded-full glass flex items-center gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={() => setDockTab('upnext')}
          aria-pressed={dockTab === 'upnext'}
          className={`flex-1 h-9 text-xs font-semibold rounded-full transition-colors cursor-pointer text-center ${
            dockTab === 'upnext'
              ? 'bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_18px_-6px_var(--aura-1)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Up next
        </button>
        <button
          type="button"
          onClick={() => setDockTab('lyrics')}
          aria-pressed={dockTab === 'lyrics'}
          className={`flex-1 h-9 text-xs font-semibold rounded-full transition-colors cursor-pointer text-center ${
            dockTab === 'lyrics'
              ? 'bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_18px_-6px_var(--aura-1)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Lyrics
        </button>
      </div>

      {/* Dock Tab Content */}
      <div className="flex-1 min-h-0 border-t border-[var(--border-subtle)] overflow-hidden flex flex-col">
        {dockTab === 'upnext' ? (
          <Queue />
        ) : (
          <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading lyrics...</div>}>
            <LyricsView />
          </Suspense>
        )}
      </div>

      <DockPasteModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onConfirm={(videoId) => setCustomVideoOverride(videoId)}
      />
    </aside>
  )
}
