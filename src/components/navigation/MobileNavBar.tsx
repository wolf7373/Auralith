import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { Home, Search, Library, Settings } from '../ui'

const TABS: { id: ActiveTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function MobileNavBar() {
  const activeTab = useUIStore((s) => s.activeTab)
  const setActiveTab = useUIStore((s) => s.setActiveTab)

  return (
    <nav
      className="np-hide md:hidden h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] bg-[var(--bg-glass-strong)] backdrop-blur-xl flex items-center justify-around z-40 select-none flex-shrink-0"
      aria-label="Mobile Navigation"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id)
              navigateTo(id)
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[44px] min-w-[64px] flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
              isActive ? 'text-[var(--color-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className={`px-4 py-1 rounded-full transition-colors ${isActive ? 'bg-[var(--color-primary-tint)]' : ''}`}>
              <Icon className="w-5 h-5" />
            </span>
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
