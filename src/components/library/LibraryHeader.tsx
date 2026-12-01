import { useState } from 'react'
import { useLibraryStore } from '../../stores/libraryStore'
import { bytesParts, formatBytes, vaultSummary } from '../../utils/librarySummary'
import { Plus } from '../ui'
import { CountUp } from './CountUp'
import { CreatePlaylistModal } from './CreatePlaylistModal'

const NUM = 'font-display font-extrabold text-[1.6rem] md:text-[2rem] leading-none tracking-[-0.02em] text-[var(--text-primary)]'
const WORD = 'text-sm md:text-base text-[var(--text-secondary)]'

/** Big "Library" title with लाइब्रेरी, real numbers that count up (files, size on this device, liked songs), and "New playlist". */
export function LibraryHeader() {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const liked = useLibraryStore((s) => s.likedTracks.filter((t) => !t.deletedAt).length)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const { count, bytes } = vaultSummary(vault)
  const size = bytesParts(bytes)
  const files = `${count} ${count === 1 ? 'file' : 'files'}`
  const songs = liked === 1 ? 'liked song' : 'liked songs'
  const sentence = [count > 0 ? `${files}, ${formatBytes(bytes)} on this device` : 'No files on this device yet', liked > 0 ? `${liked} ${songs}` : '']
    .filter(Boolean)
    .join(', ')

  return (
    <header className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.02] text-[2.5rem] md:text-[3.5rem] text-[var(--text-primary)]">Library</h1>
          <p lang="hi" className="mt-1.5 text-sm md:text-base font-semibold text-[var(--color-primary-soft)]">
            लाइब्रेरी
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          aria-label="New playlist"
          title="New playlist"
          className="shrink-0 mt-1 w-14 h-14 rounded-[20px] bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[0_0_26px_-6px_var(--aura-1)] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>
      <p className="sr-only">{sentence}</p>
      <div aria-hidden className="flex flex-wrap items-baseline gap-x-6 gap-y-3">
        {count > 0 ? (
          <>
            <span className="flex items-baseline gap-1.5">
              <CountUp value={count} className={NUM} />
              <span className={WORD}>{count === 1 ? 'file' : 'files'}</span>
            </span>
            <span className="flex items-baseline gap-1.5">
              <CountUp key={size.unit} value={size.value} decimals={size.decimals} className={NUM} />
              <span className={WORD}>{size.unit} on this device</span>
            </span>
          </>
        ) : (
          <span className={WORD}>No files on this device yet</span>
        )}
        {liked > 0 && (
          <span className="flex items-baseline gap-1.5">
            <CountUp value={liked} className={NUM} />
            <span className={WORD}>{songs}</span>
          </span>
        )}
      </div>
      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </header>
  )
}
