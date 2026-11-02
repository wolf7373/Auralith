import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { Home, Search, Library, Box, Music, Plus, motion, PressScale } from '../ui'

interface NavItem {
  id: ActiveTab
  label: string
  icon: typeof Home
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'visualizer', label: '3D Studio', icon: Box },
]

export function Sidebar() {
  const activeTab = useUIStore((s) => s.activeTab)
  const setActiveTab = useUIStore((s) => s.setActiveTab)

  return (
    <aside
      className="w-60 h-full flex flex-col border-r border-white/5 bg-neutral-950/70 backdrop-blur-md min-h-0 select-none"
      aria-label="Main Navigation"
    >
      <div className="h-16 px-6 flex items-center gap-3 border-b border-white/5 flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-[#7C5CFF]/20 border border-[#7C5CFF]/30 flex items-center justify-center text-[#7C5CFF]">
          <Music className="w-4 h-4" />
        </div>
        <span className="font-bold tracking-tight text-white text-base">Again-gain</span>
      </div>

      <nav className="p-3 space-y-1 flex-shrink-0">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <PressScale key={id}>
              <button
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative w-full min-h-[44px] px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                  isActive ? 'text-[#7C5CFF]' : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-tab"
                    className="absolute inset-0 bg-[#7C5CFF]/15 border border-[#7C5CFF]/25 rounded-lg -z-10"
                    transition={{ type: 'spring', bounce: 0.15, duration: 0.3 }}
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{label}</span>
              </button>
            </PressScale>
          )
        })}
      </nav>

      <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold text-neutral-400 tracking-wider uppercase border-t border-white/5">
        <span>Playlists</span>
        <button
          type="button"
          disabled
          className="w-8 h-8 flex items-center justify-center text-neutral-600 rounded cursor-not-allowed opacity-60"
          title="Create Playlist (Phase 6)"
          aria-label="Create Playlist (Phase 6)"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
        <p className="text-xs text-neutral-500 italic">No playlists yet</p>
      </div>
    </aside>
  )
}
