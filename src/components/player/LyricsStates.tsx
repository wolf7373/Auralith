import { useEffect, useRef } from 'react'
import { Music } from '../ui'

export function LyricsLoadingState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[var(--text-muted)] select-none">
      <div className="w-5 h-5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mb-3" />
      <span>Lyrics load ho rahi hain...</span>
    </div>
  )
}

interface LyricsPlainViewProps {
  plainText: string
  onFindLyrics?: () => void
}

export function LyricsPlainView({ plainText, onFindLyrics }: LyricsPlainViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [plainText])

  const lineCount = plainText.split('\n').filter((l) => l.trim().length > 0).length
  const isIncomplete = lineCount > 0 && lineCount < 12

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 select-none">
      <div className="px-3 py-1.5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex items-center justify-between text-[11px]">
        <span className="text-[var(--text-secondary)]">Lyrics</span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/5 border border-white/10 text-[var(--text-muted)]">
          Not synced
        </span>
      </div>
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 pt-6 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)] space-y-4"
      >
        <div>{plainText}</div>
        {isIncomplete && (
          <div className="mt-6 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2">
            <span>Lyrics incomplete lag rahi hain? Search par tap karke doosra version chunein.</span>
            {onFindLyrics && (
              <button
                type="button"
                onClick={onFindLyrics}
                className="px-2.5 py-1 rounded-lg bg-[var(--color-primary)] text-[var(--text-inverse)] text-[10px] font-medium flex-shrink-0 cursor-pointer"
              >
                Find Lyrics
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

interface LyricsEmptyStateProps {
  onFindLyrics?: () => void
  onPasteLyrics?: () => void
  onShowAutoCaptions?: () => void
}

export function LyricsEmptyState({
  onFindLyrics,
  onPasteLyrics,
  onShowAutoCaptions,
}: LyricsEmptyStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 select-none">
      <div className="w-10 h-10 rounded-2xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]">
        <Music className="w-5 h-5" />
      </div>
      <p className="text-xs text-[var(--text-muted)]">Lyrics nahi mili</p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {onFindLyrics && (
          <button
            type="button"
            onClick={onFindLyrics}
            className="text-xs px-3 py-1.5 rounded-lg bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium cursor-pointer hover:opacity-90 transition-opacity"
          >
            Find Lyrics
          </button>
        )}
        {onPasteLyrics && (
          <button
            type="button"
            onClick={onPasteLyrics}
            className="text-xs px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
          >
            Paste Lyrics
          </button>
        )}
        {onShowAutoCaptions && (
          <button
            type="button"
            onClick={onShowAutoCaptions}
            className="text-xs px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium cursor-pointer transition-colors"
          >
            Auto captions try karo
          </button>
        )}
      </div>
    </div>
  )
}
