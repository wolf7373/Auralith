import { Video, VideoOff, Maximize2, ExternalLink, X } from '../ui'

interface DockHeaderProps {
  headerStatus: string
  isVideoMode: boolean
  onToggleVideoMode: () => void
  onFullscreen: () => void
  onOpenFullVideo: () => void
  onClosePanel: () => void
}

export function DockHeader({
  headerStatus,
  isVideoMode,
  onToggleVideoMode,
  onFullscreen,
  onOpenFullVideo,
  onClosePanel,
}: DockHeaderProps) {
  return (
    <div className="h-16 px-4 flex items-center justify-between flex-shrink-0 gap-1.5 select-none">
      <span className="flex items-center gap-2 font-display font-bold text-xs tracking-[0.02em] text-[var(--text-primary)] truncate">
        <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[var(--aura-1)] shadow-[0_0_10px_var(--aura-1)]" />
        {headerStatus}
      </span>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {/* Open Full Video (Now Playing View) Button */}
        <button
          type="button"
          onClick={onOpenFullVideo}
          className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
          title="Open full video page"
          aria-label="Open full video"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>

        {/* Fullscreen Video Button */}
        <button
          type="button"
          onClick={onFullscreen}
          className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
          title="Fullscreen (Esc to exit)"
          aria-label="Fullscreen Video"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Video Mode Toggle */}
        <button
          type="button"
          onClick={onToggleVideoMode}
          className="h-9 px-3 rounded-full glass flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
          aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
        >
          {isVideoMode ? (
            <Video className="w-3.5 h-3.5 text-[var(--aura-1)]" />
          ) : (
            <VideoOff className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{isVideoMode ? 'Audio' : 'Video'}</span>
        </button>

        {/* Close Panel Button */}
        <button
          type="button"
          data-testid="close-dock-button"
          onClick={onClosePanel}
          className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          title="Close panel"
          aria-label="Close panel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
