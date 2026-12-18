import type { LrclibResponse } from '../../services/lyrics/lrclibClient'
import { Check } from '../ui'

interface LyricsCandidateItemProps {
  item: LrclibResponse
  onSelect: (item: LrclibResponse) => void
}

export function LyricsCandidateItem({ item, onSelect }: LyricsCandidateItemProps) {
  const hasSynced = Boolean(item.syncedLyrics)
  const m = item.duration ? Math.floor(item.duration / 60) : 0
  const s = item.duration ? Math.floor(item.duration % 60) : 0
  const durFormatted = item.duration ? `${m}:${s.toString().padStart(2, '0')}` : '--:--'

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="w-full text-left p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/50 hover:bg-[var(--accent-glow-subtle)] transition-colors flex items-center justify-between gap-3 cursor-pointer group"
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
          {item.trackName || item.name}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)] truncate">
          {item.artistName} {item.albumName ? `• ${item.albumName}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className="text-[10px] font-mono text-[var(--text-muted)]">{durFormatted}</span>
        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
            hasSynced
              ? 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
              : 'bg-[var(--bg-glass-strong)] text-[var(--text-muted)]'
          }`}
        >
          {hasSynced ? 'Synced' : 'Plain'}
        </span>
        <Check className="w-3.5 h-3.5 text-[var(--color-primary)] opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </button>
  )
}

