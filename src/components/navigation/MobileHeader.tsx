import { useUIStore } from '../../stores/uiStore'
import { Music, Radio } from '../ui'

export function MobileHeader() {
  const activeTab = useUIStore((s) => s.activeTab)

  const tabLabels: Record<string, string> = {
    home: 'Home',
    search: 'Search',
    library: 'Library',
    settings: 'Settings',
    visualizer: '3D Studio',
  }

  return (
    <header
      className="md:hidden h-13 max-h-[56px] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-xl px-4 flex items-center justify-between z-30 select-none flex-shrink-0 pt-[env(safe-area-inset-top,0px)]"
      aria-label="Mobile App Header"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] flex-shrink-0 shadow-sm">
          <Music className="w-3.5 h-3.5 text-[var(--color-primary)]" />
        </div>
        <span className="font-bold tracking-tight text-[var(--text-primary)] text-sm">
          Again-gain
        </span>
      </div>

      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.04] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
        <Radio className="w-3 h-3 text-[var(--color-primary)] animate-pulse" />
        <span className="capitalize">{tabLabels[activeTab] || 'Music'}</span>
      </div>
    </header>
  )
}
