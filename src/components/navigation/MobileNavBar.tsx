import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { Home, Search, Library, Box } from '../ui'

const TABS: { id: ActiveTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'visualizer', label: '3D Studio', icon: Box },
]

export function MobileNavBar() {
  const activeTab = useUIStore((s) => s.activeTab)
  const setActiveTab = useUIStore((s) => s.setActiveTab)

  return (
    <nav
      className="md:hidden h-16 border-t border-white/5 bg-neutral-950/90 backdrop-blur-lg flex items-center justify-around z-40 select-none flex-shrink-0"
      aria-label="Mobile Navigation"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
              isActive ? 'text-emerald-400' : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

