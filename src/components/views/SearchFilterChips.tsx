import type { ComponentType } from 'react'
import { FolderOpen, MonitorPlay } from '../ui'

export type SearchFilter = 'all' | 'youtube' | 'local'

const CHIPS: { id: SearchFilter; label: string; icon?: ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'All' },
  { id: 'youtube', label: 'YouTube', icon: MonitorPlay },
  { id: 'local', label: 'Local', icon: FolderOpen },
]

interface SearchFilterChipsProps {
  value: SearchFilter
  onChange: (filter: SearchFilter) => void
  /** Saved files on this device, shown on the Local chip when there are any. */
  localCount: number
}

/** Stitch filter chips: where to look. Local searches the saved files by name, right on this device. */
export function SearchFilterChips({ value, onChange, localCount }: SearchFilterChipsProps) {
  return (
    <div role="group" aria-label="Search in" className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
      {CHIPS.map(({ id, label, icon: Icon }) => {
        const active = value === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            className={`shrink-0 h-10 px-4 rounded-full flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[var(--color-primary)] text-[var(--on-accent)] shadow-[var(--shadow-amber)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {Icon && <Icon className={`w-4 h-4 ${active ? '' : id === 'local' ? 'text-[var(--accent-secondary)]' : 'text-[var(--color-primary-soft)]'}`} />}
            {label}
            {id === 'local' && localCount > 0 && (
              <span className={`tabular-nums text-xs ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>{localCount}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
