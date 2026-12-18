import { useId, type ComponentType } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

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
  value: T | null
  onChange: (id: T) => void
}

const SLIDE = { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 } as const

/**
 * Pills on a glass track: the chalk highlight slides from the old choice to the new one (it jumps with reduced
 * motion). Scrolls sideways on small screens.
 */
export function FilterChips<T extends string>({ label, options, value, onChange }: FilterChipsProps<T>) {
  const pillId = useId()
  const reduce = useReducedMotion()
  return (
    <div className="overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
      <div role="group" aria-label={label} className="inline-flex items-center gap-1 p-1 rounded-full glass">
        {options.map(({ id, label: text, icon: Icon, iconClass, count }) => {
          const active = value === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-pressed={active}
              className={`relative shrink-0 h-10 px-4 rounded-full flex items-center gap-2 text-sm font-semibold cursor-pointer transition-colors duration-200 outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)] ${
                active ? 'text-[var(--on-accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={pillId}
                  transition={reduce ? { duration: 0 } : SLIDE}
                  className="absolute inset-0 rounded-full bg-[var(--text-primary)] shadow-[0_0_24px_-6px_var(--aura-1)]"
                />
              )}
              {Icon && <Icon className={`relative w-4 h-4 ${active ? '' : (iconClass ?? 'text-[var(--color-primary-soft)]')}`} />}
              <span className="relative">{text}</span>
              {!!count && count > 0 && (
                <span className={`relative tabular-nums text-xs ${active ? 'opacity-70' : 'text-[var(--text-muted)]'}`}>{count}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
