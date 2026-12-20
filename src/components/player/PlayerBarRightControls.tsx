import { useState, useEffect } from 'react'
import { VolumeSlider, Video, VideoOff, ListMusic, Maximize2, Minimize2, PressScale } from '../ui'
import { useQueueStore } from '../../stores/queueStore'
import { SleepTimerControl } from './SleepTimerControl'

interface PlayerBarRightControlsProps {
  volume: number
  isMuted: boolean
  isVideoMode: boolean
  isQueueOpen: boolean
  onVolumeChange: (v: number) => void
  onToggleMute: () => void
  onToggleVideoMode: () => void
  onToggleQueue: () => void
}

export function PlayerBarRightControls({
  volume,
  isMuted,
  isVideoMode,
  isQueueOpen,
  onVolumeChange,
  onToggleMute,
  onToggleVideoMode,
  onToggleQueue,
}: PlayerBarRightControlsProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const hasUpcoming = useQueueStore((s) => s.queue.length - 1 - s.currentIndex > 0)

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handleFsChange)
    return () => document.removeEventListener('fullscreenchange', handleFsChange)
  }, [])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {})
    } else {
      void document.exitFullscreen().catch(() => {})
    }
  }

  return (
    <div className="flex items-center justify-end gap-2.5 pl-4">
      <VolumeSlider
        volume={volume}
        isMuted={isMuted}
        onVolumeChange={onVolumeChange}
        onToggleMute={onToggleMute}
      />
      <SleepTimerControl />
      <PressScale>
        <button
          type="button"
          data-testid="toggle-queue-button"
          onClick={onToggleQueue}
          aria-expanded={isQueueOpen}
          className={`relative w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)] ${
            isQueueOpen
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/40 shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]'
          }`}
          aria-label={isQueueOpen ? 'Close queue' : 'Open queue'}
          title={isQueueOpen ? 'Close queue' : 'Open queue'}
        >
          <ListMusic className="w-4 h-4" />
          {!isQueueOpen && hasUpcoming && (
            <span
              data-testid="queue-upcoming-dot"
              aria-hidden="true"
              className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)]"
            />
          )}
        </button>
      </PressScale>
      <PressScale>
        <button
          type="button"
          onClick={onToggleVideoMode}
          className={`w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
            isVideoMode
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/40 shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]'
          }`}
          aria-label={isVideoMode ? 'Hide Video' : 'Show Video'}
          title={isVideoMode ? 'Hide Video' : 'Show Video'}
        >
          {isVideoMode ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
        </button>
      </PressScale>
      <PressScale>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl hover:bg-[var(--bg-glass-strong)] transition-colors cursor-pointer"
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </PressScale>
    </div>
  )
}
