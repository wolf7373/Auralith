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
    <section aria-label="Quick imports" className="rounded-[28px] glass p-5 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-baseline gap-2 flex-wrap">
          <h2 className="whitespace-nowrap font-display font-bold text-[1.15rem] tracking-[-0.01em] text-[var(--text-primary)]">Quick imports</h2>
          <span lang="hi" className="text-sm font-medium text-[var(--color-primary-soft)]/80">
            तुरंत सुनें
          </span>
        </div>
        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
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
          className="w-full h-12 rounded-2xl bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] pl-12 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        />
      </form>

      <label className="flex h-12 items-center justify-center gap-2.5 rounded-2xl bg-[var(--text-primary)] text-[var(--on-accent)] hover:brightness-110 shadow-[0_0_28px_-8px_var(--aura-1)] text-sm font-semibold cursor-pointer transition focus-within:ring-2 focus-within:ring-[var(--color-primary)]">
        <FolderOpen className="w-5 h-5" />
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
