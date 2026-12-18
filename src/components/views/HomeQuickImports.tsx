import { useEffect, useState } from 'react'
import { Search, FolderOpen } from '../ui'
import { navigateTo } from '../../utils/hashRouter'
import { useLocalFileImport } from '../../hooks/useLocalFileImport'

/** Compact Home search bar (debounced live navigation to Search) + secondary "Open file" picker. */
export function HomeQuickImports() {
  const [query, setQuery] = useState('')
  const { importFile, error } = useLocalFileImport()

  const goSearch = (raw: string) => {
    const q = raw.trim()
    if (q) navigateTo('search', { query: q })
  }

  useEffect(() => {
    const q = query.trim()
    if (!q) return
    const timer = window.setTimeout(() => {
      navigateTo('search', { query: q })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [query])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    goSearch(query)
  }

  return (
    <section aria-label="Search and open file" className="space-y-2">
      <div className="flex flex-col sm:flex-row gap-3">
        <form role="search" onSubmit={submit} className="relative flex-1">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search songs"
            placeholder="Search a song or artist"
            enterKeyHint="search"
            className="w-full h-12 rounded-2xl bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] pl-4 pr-12 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--aura-1)] focus:shadow-[0_0_24px_-6px_var(--aura-1)]"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass)] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        <label className="sm:shrink-0 px-5 flex h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] hover:border-[var(--border-hover)] text-[var(--text-primary)] text-sm font-semibold cursor-pointer transition focus-within:ring-2 focus-within:ring-[var(--aura-1)]">
          <FolderOpen className="w-4 h-4 text-[var(--text-secondary)]" />
          <span>Open file</span>
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              void importFile(e.target.files?.[0])
              e.target.value = '' // so picking the same file again still fires
            }}
            className="sr-only"
          />
        </label>
      </div>
      {error && <p className="text-xs text-[var(--error)]">{error}</p>}
    </section>
  )
}
