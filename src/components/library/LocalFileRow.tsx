import { memo } from 'react'
import type { VaultAudioMetadata } from '../../services/vault/vaultDb'
import { localFormat, formatClock } from '../../utils/trackBadge'
import { formatBytes } from '../../utils/librarySummary'
import { cleanArtistName } from '../../utils/cleanArtist'
import { Dropdown, ListPlus, MoreVertical, Plus, Trash2, type DropdownItem } from '../ui'
import { LocalCover } from '../views/LocalCover'

// FLAC and WAV are lossless file types (a fact about the format, not a quality claim), so they get the amber chip.
const LOSSLESS = new Set(['FLAC', 'WAV'])

interface LocalFileRowProps {
  meta: VaultAudioMetadata
  isActive?: boolean
  onPlay: () => void
  onAddToQueue: () => void
  onAddToPlaylist: () => void
  /** Left out where deleting does not belong (the library overview). */
  onDelete?: () => void
}

/** Glass local file row (74 px high, like the result rows): drawn cover, title with the real file format, artist, file size and length, and a menu. */
export const LocalFileRow = memo(function LocalFileRow({ meta, isActive = false, onPlay, onAddToQueue, onAddToPlaylist, onDelete }: LocalFileRowProps) {
  const format = localFormat(meta)
  const items: DropdownItem[] = [
    { key: 'queue', label: 'Add to queue', icon: <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />, onClick: onAddToQueue },
    { key: 'playlist', label: 'Add to playlist', icon: <ListPlus className="w-3.5 h-3.5 text-[var(--color-primary)]" />, onClick: onAddToPlaylist },
    ...(onDelete
      ? [
          { type: 'divider' as const, key: 'd' },
          { key: 'delete', label: 'Delete from this device', icon: <Trash2 className="w-3.5 h-3.5 text-[var(--error)]" />, onClick: onDelete },
        ]
      : []),
  ]

  return (
    <div
      className={`flex items-center gap-1 pl-2 pr-1 py-2 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-200 ${
        isActive
          ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)]/50 shadow-[0_16px_40px_-26px_var(--aura-1)]'
          : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] hover:bg-[var(--bg-glass-strong)] hover:border-[var(--border-hover)]'
      }`}
    >
      <button type="button" onClick={onPlay} aria-label={`Play ${meta.title}`} className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer">
        <span className="relative w-14 h-14 shrink-0 rounded-xl overflow-hidden">
          <LocalCover track={{ id: meta.id, title: meta.title }} small />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 min-w-0">
            <span className={`text-sm font-semibold truncate ${isActive ? 'text-[var(--color-primary-soft)]' : 'text-[var(--text-primary)]'}`}>
              {meta.title}
            </span>
            {format && (
              <span
                className={`shrink-0 px-1.5 rounded text-[11px] font-bold leading-4 ${
                  LOSSLESS.has(format)
                    ? 'bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)]'
                    : 'bg-[var(--bg-highest)] text-[var(--text-secondary)]'
                }`}
              >
                {format}
              </span>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] min-w-0">
            <span className="truncate">{cleanArtistName(meta.artist)}</span>
            <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{formatBytes(meta.size)}</span>
            {meta.duration > 0 && <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{formatClock(meta.duration)}</span>}
          </span>
        </span>
      </button>
      <Dropdown items={items}>
        <button
          type="button"
          aria-label={`Options for ${meta.title}`}
          className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-highest)] transition-colors cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </Dropdown>
    </div>
  )
})
