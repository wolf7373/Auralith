import { Video, VideoOff } from '../ui'

interface DockHeaderProps {
  headerStatus: string
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function DockHeader({
  headerStatus,
  isVideoMode,
  onToggleVideoMode,
}: DockHeaderProps) {
  return (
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
        {isVideoMode ? (
          <Video className="w-3.5 h-3.5 text-[var(--color-primary)]" />
        ) : (
          <VideoOff className="w-3.5 h-3.5" />
        )}
        <span>{isVideoMode ? 'Audio Art' : 'Video'}</span>
      </button>
    </div>
  )
}

