import { Search } from '../ui'

export function SearchPlaceholder() {
  return (
    <div className="p-8 max-w-2xl mx-auto flex flex-col items-center justify-center text-center gap-4 min-h-[50vh]">
      <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400">
        <Search className="w-7 h-7" />
      </div>
      <div>
        <h2 className="text-lg font-semibold text-white">Search &amp; Discovery</h2>
        <p className="text-xs text-neutral-400 mt-1 max-w-md">
          Multi-provider fallback chain (Invidious, Piped, and optional YouTube Data API) is scheduled for <strong>Phase 4</strong>.
        </p>
      </div>
    </div>
  )
}

