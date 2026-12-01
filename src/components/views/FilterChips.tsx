import type { ComponentType } from 'react'

export interface FilterChipOption<T extends string> {
  id: T
  label: string
  icon?: ComponentType<{ className?: string }>
  /** Colour class for the icon when the chip is not selected. */
  iconClass?: string
  /** Shown after the label when above 0. */
  count?: number
}

interface FilterChipsProps<T extends string> {
  /** Accessible name of the group, e.g. "Search in". */
  label: string
  options: FilterChipOption<T>[]
  /** null: no chip selected (e.g. Home moods before one is picked). */
  value: T | null
  onChange: (id: T) => void
}

/** Stitch pill chips: one selected (amber), the rest quiet. Scrolls sideways on small screens. */
export function FilterChips<T extends string>({ label, options, value, onChange }: FilterChipsProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
      {options.map(({ id, label: text, icon: Icon, iconClass, count }) => {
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
            {Icon && <Icon className={`w-4 h-4 ${active ? '' : (iconClass ?? 'text-[var(--color-primary-soft)]')}`} />}
            {text}
            {!!count && count > 0 && (
              <span className={`tabular-nums text-xs ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>{count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
