import type { ReactNode } from 'react'

interface SectionHeaderProps {
  title: string
  /** Small Devanagari subtitle (user decision: Hindi on section titles only). */
  hindi?: string
  subtitle?: string
  icon?: ReactNode
  chip?: string
  action?: { label: string; onClick: () => void; icon?: ReactNode }
}

export function SectionHeader({ title, hindi, subtitle, icon, chip, action }: SectionHeaderProps) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          {icon}
          <h2 className="font-display font-bold text-[1.15rem] md:text-[1.3rem] tracking-[-0.01em] text-[var(--text-primary)]">{title}</h2>
          {hindi && (
            <span lang="hi" className="text-sm font-medium text-[var(--color-primary-soft)]/80">
              {hindi}
            </span>
          )}
          {chip && (
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-highest)] text-xs font-medium text-[var(--text-secondary)]">
              {chip}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{subtitle}</p>}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 min-h-[44px] px-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-soft)] cursor-pointer transition-colors"
        >
          {action.label}
          {action.icon}
        </button>
      )}
    </div>
  )
}
