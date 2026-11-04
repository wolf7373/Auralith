import { Clock } from '../ui'

interface SearchHistoryChipsProps {
  history: string[]
  onSelectQuery: (query: string) => void
  onClearHistory: () => void
}

export function SearchHistoryChips({
  history,
  onSelectQuery,
  onClearHistory,
}: SearchHistoryChipsProps) {
  if (history.length === 0) return null

  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="flex items-center gap-1.5 font-medium">
          <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          Recent Searches
        </span>
        <button
          type="button"
          onClick={onClearHistory}
          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          Clear
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {history.map((query) => (
          <button
            key={query}
            type="button"
            onClick={() => onSelectQuery(query)}
            className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/40 text-xs text-[var(--text-primary)] transition-all cursor-pointer flex items-center gap-1 max-w-[220px]"
            title={query}
          >
            <span className="truncate">{query}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

