import type { ReactNode } from 'react'
import type { LibraryTab } from '../../stores/uiStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { formatBytes, vaultSummary } from '../../utils/librarySummary'
import { Heart, FolderOpen } from '../ui'

interface TileProps {
  onClick: () => void
  label: string
  hindi: string
  icon: ReactNode
  line: ReactNode
  /** Small chip in the top-right corner. */
  corner?: ReactNode
  className: string
}

function Tile({ onClick, label, hindi, icon, line, corner, className }: TileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative min-w-0 p-4 md:p-5 rounded-3xl text-left flex flex-col gap-4 cursor-pointer transition-colors ${className}`}
    >
      {icon}
      {corner && <span className="absolute top-4 right-4 md:top-5 md:right-5">{corner}</span>}
      <span className="min-w-0">
        <span className="block text-subtitle text-[var(--text-primary)] truncate">{label}</span>
        <span lang="hi" className="block text-xs text-[var(--text-secondary)] truncate">
          {hindi}
        </span>
        <span className="mt-1.5 flex items-center gap-2 text-sm min-w-0">{line}</span>
      </span>
    </button>
  )
}

/** Stitch tiles: Liked songs and the files saved on this device. Real counts only. */
export function LibraryTiles({ onShow }: { onShow: (tab: LibraryTab) => void }) {
  const likedCount = useLibraryStore((s) => s.likedTracks.filter((t) => !t.deletedAt).length)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const { count, bytes, topFormat } = vaultSummary(vault)

  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4">
      <Tile
        onClick={() => onShow('liked')}
        label="Liked songs"
        hindi="पसंद किए गाने"
        className="bg-[var(--accent-secondary)]/12 hover:bg-[var(--accent-secondary)]/18"
        icon={
          <span className="w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[var(--like)] to-[var(--accent-secondary)] text-[var(--on-accent)] shadow-[var(--shadow-card)]">
            <Heart className="w-6 h-6" />
          </span>
        }
        line={
          <span className="text-[var(--accent-secondary)] tabular-nums">
            {likedCount} {likedCount === 1 ? 'song' : 'songs'}
          </span>
        }
      />
      <Tile
        onClick={() => onShow('local')}
        label="Local files"
        hindi="स्थानीय फ़ाइलें"
        className="bg-[var(--bg-low)] hover:bg-[var(--bg-surface)]"
        icon={
          <span className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[var(--bg-highest)] text-[var(--color-primary)]">
            <FolderOpen className="w-6 h-6" />
          </span>
        }
        corner={
          topFormat && (
            <span className="px-2 rounded-md bg-[var(--bg-lowest)] text-[11px] font-semibold leading-5 text-[var(--text-secondary)]">{topFormat}</span>
          )
        }
        line={
          <span className="text-[var(--color-primary-soft)] tabular-nums truncate">
            {count > 0 ? `${count} ${count === 1 ? 'file' : 'files'} · ${formatBytes(bytes)}` : 'Add files'}
          </span>
        }
      />
    </div>
  )
}
