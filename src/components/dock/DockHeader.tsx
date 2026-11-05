import { Video, VideoOff, Maximize2, ExternalLink } from '../ui'

interface DockHeaderProps {
  headerStatus: string
  isVideoMode: boolean
  onToggleVideoMode: () => void
  onFullscreen: () => void
  onOpenFullVideo: () => void
}

export function DockHeader({
  headerStatus,
  isVideoMode,
  onToggleVideoMode,
  onFullscreen,
  onOpenFullVideo,
}: DockHeaderProps) {
  return (
    <div className="h-14 px-3 flex items-center justify-between border-b border-[var(--border-subtle)] flex-shrink-0 gap-1.5 select-none">
      <span className="font-semibold text-[11px] tracking-wider uppercase text-[var(--text-secondary)] truncate">
        {headerStatus}
      </span>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {/* Open Full Video (Now Playing View) Button */}
        <button
          type="button"
          onClick={onOpenFullVideo}
          className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
          title="Open full video page"
          aria-label="Open full video"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>

        {/* Fullscreen Video Button */}
        <button
          type="button"
          onClick={onFullscreen}
          className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
          title="Fullscreen (Esc to exit)"
          aria-label="Fullscreen Video"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Video Mode Toggle */}
        <button
          type="button"
          onClick={onToggleVideoMode}
          className="px-2 py-1 rounded-lg flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
          aria-label={isVideoMode ? 'Switch to Audio' : 'Switch to Video'}
        >
          {isVideoMode ? (
            <Video className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          ) : (
            <VideoOff className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{isVideoMode ? 'Audio' : 'Video'}</span>
        </button>
      </div>
    </div>
  )
}
