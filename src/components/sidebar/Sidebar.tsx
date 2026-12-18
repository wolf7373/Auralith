import { useState } from 'react'
import { useUIStore, type ActiveTab } from '../../stores/uiStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { navigateTo } from '../../utils/hashRouter'
import { Home, Search, Library, Settings, Plus, PressScale } from '../ui'
import { CreatePlaylistModal } from '../library/CreatePlaylistModal'
import { SidebarStatsCard } from './SidebarStatsCard'
import { APP_NAME } from '../../config/app'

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
  const activePlaylistId = useUIStore((s) => s.activePlaylistId)
  const setActiveTab = useUIStore((s) => s.setActiveTab)
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  return (
    <aside
      className="w-60 h-full flex flex-col border-r border-[var(--border-subtle)] bg-transparent min-h-0 select-none flex-shrink-0"
      aria-label="Main Navigation"
    >
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center gap-3 flex-shrink-0">
        <img src="/auralith-logo.png" alt="Auralith logo" width={40} height={40} className="w-10 h-10 rounded-xl object-contain flex-shrink-0" />
        <span className="font-display font-extrabold tracking-[-0.03em] text-[var(--text-primary)] text-lg">{APP_NAME}</span>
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
                className={`relative w-full min-h-[44px] px-4 py-2.5 rounded-full flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)] ${
                  isActive
                    ? 'bg-[var(--color-primary-tint)] text-[var(--text-primary)] font-semibold shadow-[inset_0_0_0_1px_var(--aura-1)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[var(--aura-1)]' : ''}`} />
                <span>{label}</span>
              </button>
            </PressScale>
          )
        })}
      </nav>

      {/* Playlists Header */}
      <div className="mx-3 mt-2 pt-3 px-2 pb-1 flex items-center justify-between border-t border-[var(--border-subtle)]">
        <span className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--text-primary)]">Playlists</span>
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="w-8 h-8 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer transition-colors"
          title="Create Playlist"
          aria-label="Create Playlist"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Playlists List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 min-h-0 space-y-0.5">
        {playlists.length === 0 ? (
          <p className="px-2 py-3 text-xs text-[var(--text-muted)]">No playlists yet</p>
        ) : (
          playlists.map((pl) => {
            const isSelected = activeTab === 'playlist' && activePlaylistId === pl.id
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigateTo('playlist', { playlistId: pl.id })}
                className={`w-full px-4 py-2 rounded-full text-left text-[13px] font-medium truncate flex items-center justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--color-primary-tint)] text-[var(--text-primary)] font-semibold shadow-[inset_0_0_0_1px_var(--aura-1)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]'
                }`}
              >
                <span className="truncate flex-1">{pl.name}</span>
                <span className="text-[10px] text-[var(--text-muted)] ml-2 flex-shrink-0">
                  {pl.trackIds.length}
                </span>
              </button>
            )
          })
        )}
      </div>

      <SidebarStatsCard />
      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </aside>
  )
}
