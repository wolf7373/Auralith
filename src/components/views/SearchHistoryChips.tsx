import { X } from '../ui'
import { SectionHeader } from './SectionHeader'

interface SearchHistoryChipsProps {
  history: string[]
  onSelectQuery: (query: string) => void
  onRemoveQuery: (query: string) => void
  onClearHistory: () => void
}

/** Stitch "Recent searches": tap a chip to search again, x drops one, "Clear history" drops all. */
export function SearchHistoryChips({ history, onSelectQuery, onRemoveQuery, onClearHistory }: SearchHistoryChipsProps) {
  if (history.length === 0) return null

  return (
    <section aria-label="Recent searches" className="space-y-3">
      <SectionHeader title="Recent searches" hindi="हाल की खोजें" action={{ label: 'Clear history', onClick: onClearHistory }} />
      <div className="flex flex-wrap gap-2">
        {history.map((query) => (
          <div
            key={query}
            className="flex items-center max-w-full rounded-full bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <button
              type="button"
              onClick={() => onSelectQuery(query)}
              title={query}
              className="min-h-[40px] pl-4 pr-1 text-sm font-medium text-[var(--text-primary)] truncate max-w-[220px] cursor-pointer"
            >
              {query}
            </button>
            <button
              type="button"
              onClick={() => onRemoveQuery(query)}
              aria-label={`Remove "${query}"`}
              className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
