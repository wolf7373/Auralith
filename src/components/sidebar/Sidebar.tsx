import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { Home, Search, Library, Settings, Box, Music, Plus, PressScale } from '../ui'

interface NavItem {
  id: ActiveTab
  label: string
  icon: typeof Home
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const activeTab = useUIStore((s) => s.activeTab)
  const setActiveTab = useUIStore((s) => s.setActiveTab)

  return (
    <aside
      className="w-60 h-full flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] min-h-0 select-none flex-shrink-0"
      aria-label="Main Navigation"
    >
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-[var(--border-subtle)] flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)]">
          <Music className="w-4 h-4" />
        </div>
        <span className="font-bold tracking-tight text-[var(--text-primary)] text-base">Again-gain</span>
      </div>

      {/* Main Nav */}
      <nav className="p-3 space-y-1 flex-shrink-0">
        {PRIMARY_NAV.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <PressScale key={id}>
              <button
                type="button"
                onClick={() => {
                  setActiveTab(id)
                  navigateTo(id)
                }}
                className={`relative w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[var(--color-primary)]' : ''}`} />
                <span>{label}</span>
              </button>
            </PressScale>
          )
        })}

        {/* 3D Studio Compact Item */}
        <PressScale>
          <button
            type="button"
            onClick={() => {
              setActiveTab('visualizer')
              navigateTo('visualizer')
            }}
            className={`w-full min-h-[36px] px-3 py-1.5 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'visualizer'
                ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] font-semibold border border-[var(--border-subtle)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Studio</span>
          </button>
        </PressScale>
      </nav>

      {/* Playlists Header */}
      <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] tracking-wider uppercase border-t border-[var(--border-subtle)]">
        <span>Playlists</span>
        <button
          type="button"
          disabled
          className="w-7 h-7 flex items-center justify-center text-[var(--text-muted)] rounded cursor-not-allowed opacity-60"
          title="Create Playlist (Phase 6)"
          aria-label="Create Playlist (Phase 6)"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Playlists Empty State */}
      <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
        <p className="text-xs text-[var(--text-muted)] italic">No playlists yet</p>
      </div>
    </aside>
  )
}
