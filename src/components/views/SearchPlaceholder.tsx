import { Search } from '../ui'

export function SearchPlaceholder() {
  return (
    <div className="p-8 max-w-2xl mx-auto flex flex-col items-center justify-center text-center gap-4 min-h-[50vh]">
      <div className="w-14 h-14 rounded-full glass flex items-center justify-center text-[var(--text-secondary)]">
        <Search className="w-7 h-7" />
      </div>
      <div>
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Search &amp; Discovery</h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md">
          Multi-provider fallback chain (Invidious, Piped, and optional YouTube Data API) is scheduled for <strong>Phase 4</strong>.
        </p>
      </div>
    </div>
  )
}

