import { Music, Search } from '../ui'
import { navigateTo } from '../../utils/hashRouter'
import { APP_NAME } from '../../config/app'

export function MobileHeader() {
  return (
    <header
      className="md:hidden h-14 max-h-[56px] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-xl px-4 flex items-center justify-between z-30 select-none flex-shrink-0 pt-[env(safe-area-inset-top,0px)]"
      aria-label="Mobile App Header"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] flex-shrink-0 shadow-sm">
          <Music className="w-3.5 h-3.5 text-[var(--color-primary)]" />
        </div>
        <span className="font-bold tracking-tight text-[var(--text-primary)] text-sm">
          {APP_NAME}
        </span>
      </div>

      <button
        type="button"
        onClick={() => navigateTo('search')}
        className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        aria-label="Open Search"
      >
        <Search className="w-4 h-4" />
      </button>
    </header>
  )
}
