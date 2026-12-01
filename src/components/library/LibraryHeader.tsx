import { useState } from 'react'
import { useLibraryStore } from '../../stores/libraryStore'
import { formatBytes, vaultSummary } from '../../utils/librarySummary'
import { Plus } from '../ui'
import { CreatePlaylistModal } from './CreatePlaylistModal'

/** Stitch library header: title with Hindi, what is saved on this device, and the amber "new playlist" button. */
export function LibraryHeader() {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const { count, bytes } = vaultSummary(vault)

  return (
    <header className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-display text-[var(--text-primary)]">
          Your library{' '}
          <span lang="hi" className="text-lg font-medium text-[var(--color-primary-soft)]/80 align-middle">
            लाइब्रेरी
          </span>
        </h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <span aria-hidden="true" className={`w-2 h-2 rounded-full ${count > 0 ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-highest)]'}`} />
          {count > 0
            ? `${count} ${count === 1 ? 'file' : 'files'} · ${formatBytes(bytes)} saved on this device`
            : 'No files saved on this device yet'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setIsCreateOpen(true)}
        aria-label="New playlist"
        title="New playlist"
        className="shrink-0 w-14 h-14 rounded-2xl bg-[var(--color-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[var(--shadow-amber)] hover:brightness-110 active:scale-95 transition cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>
      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </header>
  )
}
