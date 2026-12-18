import { Search } from '../ui'
import { navigateTo } from '../../utils/hashRouter'
import { APP_NAME } from '../../config/app'

export function MobileHeader() {
  return (
    <header
      className="np-hide md:hidden h-14 max-h-[56px] bg-[var(--bg-base)]/80 backdrop-blur-xl px-5 flex items-center justify-between z-30 select-none flex-shrink-0 pt-[env(safe-area-inset-top,0px)]"
      aria-label="Mobile App Header"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <img src="/auralith-logo.png" alt="Auralith logo" width={36} height={36} className="w-9 h-9 rounded-xl object-contain flex-shrink-0" />
        <span className="font-extrabold tracking-tight text-[var(--text-primary)] text-lg">
          {APP_NAME}
        </span>
      </div>

      <button
        type="button"
        onClick={() => navigateTo('search')}
        className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        aria-label="Open Search"
      >
        <Search className="w-4 h-4" />
      </button>
    </header>
  )
}
