import { Music } from '../ui'

export function LyricsLoadingState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[var(--text-muted)] select-none">
      <div className="w-5 h-5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mb-3" />
      <span>Lyrics load ho rahi hain...</span>
    </div>
  )
}

export function LyricsPlainView({ plainText }: { plainText: string }) {
  return (
    <div className="flex-1 flex flex-col h-full min-h-0 select-none">
      <div className="px-3 py-1.5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-secondary)]">Lyrics</span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/5 border border-white/10 text-[var(--text-muted)]">
          Not synced
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
        {plainText}
      </div>
    </div>
  )
}

interface LyricsEmptyStateProps {
  onFindLyrics?: () => void
}

export function LyricsEmptyState({ onFindLyrics }: LyricsEmptyStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 select-none">
      <div className="w-10 h-10 rounded-2xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]">
        <Music className="w-5 h-5" />
      </div>
      <p className="text-xs text-[var(--text-muted)]">Lyrics nahi mili</p>
      {onFindLyrics && (
        <button
          type="button"
          onClick={onFindLyrics}
          className="text-xs px-3 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium cursor-pointer"
        >
          Find Lyrics
        </button>
      )}
    </div>
  )
}
