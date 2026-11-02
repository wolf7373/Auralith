import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { Home, Search, Library, Box, Music, Plus } from '../ui'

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
        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <Music className="w-4 h-4" />
        </div>
        <span className="font-bold tracking-tight text-white text-base">Again-gain</span>
      </div>

      <nav className="p-3 space-y-1 flex-shrink-0">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`w-full min-h-[44px] px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold text-neutral-400 tracking-wider uppercase border-t border-white/5">
        <span>Playlists</span>
        <button
          type="button"
          className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-white rounded hover:bg-white/5 cursor-pointer"
          aria-label="Create Playlist"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1 min-h-0">
        {['Favorites', 'Chill Mix', 'Road Trip', 'Gym Workout', 'Deep Focus'].map((name) => (
          <button
            key={name}
            type="button"
            className="w-full min-h-[44px] px-3 py-2 rounded-lg text-left text-sm text-neutral-400 hover:text-neutral-200 hover:bg-white/5 truncate transition-colors cursor-pointer"
          >
            {name}
          </button>
        ))}
      </div>
    </aside>
  )
}

