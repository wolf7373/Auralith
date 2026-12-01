import { useState } from 'react'
import { Search, FolderOpen } from '../ui'
import { navigateTo } from '../../utils/hashRouter'
import { useLocalFileImport } from '../../hooks/useLocalFileImport'

/** Search box (opens Search with the query) + "open a local file" picker that plays it. */
export function HomeQuickImports() {
  const [query, setQuery] = useState('')
  const { importFile, error } = useLocalFileImport()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (q) navigateTo('search', { query: q })
  }

  return (
    <section aria-label="Quick imports" className="rounded-3xl bg-[var(--bg-low)] p-5 md:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-baseline gap-2 flex-wrap">
          <h2 className="text-title text-[var(--text-primary)]">Quick imports</h2>
          <span lang="hi" className="text-sm font-medium text-[var(--color-primary-soft)]/80">
            तुरंत सुनें
          </span>
        </div>
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--accent-primary)]/20 text-[11px] font-medium text-[var(--accent-secondary)]">
          Local audio supported
        </span>
      </div>
      <p className="text-sm text-[var(--text-secondary)]">
        Search YouTube, or play an MP3, FLAC, WAV or M4A file from this device.
      </p>

      <form role="search" onSubmit={submit} className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-muted)] pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search songs"
          placeholder="Search a song, artist or Hindi track"
          enterKeyHint="search"
          className="w-full h-12 rounded-2xl bg-[var(--bg-lowest)] pl-12 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        />
      </form>

      <label className="flex h-12 items-center justify-center gap-2.5 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-highest)] text-sm font-medium text-[var(--text-primary)] cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[var(--color-primary)]">
        <FolderOpen className="w-5 h-5 text-[var(--color-primary)]" />
        <span>Open local audio file</span>
        <input type="file" accept="audio/*" onChange={(e) => {
            void importFile(e.target.files?.[0])
            e.target.value = '' // so picking the same file again still fires
          }} className="sr-only" />
      </label>
      {error && <p className="text-xs text-[var(--error)]">{error}</p>}
    </section>
  )
}
