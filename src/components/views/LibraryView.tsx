import { useUIStore, type LibraryTab } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { Music, Heart, HardDrive, Clock } from '../ui'
import { PlaylistsTab } from '../library/PlaylistsTab'
import { LikedSongsTab } from '../library/LikedSongsTab'
import { LocalVaultSection } from '../library/LocalVaultSection'
import { HistoryTab } from '../library/HistoryTab'

const TABS: Array<{ id: LibraryTab; label: string; icon: typeof Music }> = [
  { id: 'playlists', label: 'Playlists', icon: Music },
  { id: 'liked', label: 'Liked', icon: Heart },
  { id: 'local', label: 'Local files', icon: HardDrive },
  { id: 'history', label: 'History', icon: Clock },
]

export function LibraryView() {
  const libraryTab = useUIStore((s) => s.libraryTab)
  const setLibraryTab = useUIStore((s) => s.setLibraryTab)

  const handleTabChange = (tab: LibraryTab) => {
    setLibraryTab(tab)
    navigateTo('library', { libraryTab: tab })
  }

  return (
    <div className="pt-6 pb-12 px-4 sm:px-6 max-w-5xl mx-auto space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">Your Music Vault</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Personal playlists, liked songs, offline vault, and listening history
        </p>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-x-auto select-none">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = libraryTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--color-primary)] text-[var(--on-accent)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {libraryTab === 'playlists' && <PlaylistsTab />}
        {libraryTab === 'liked' && <LikedSongsTab />}
        {libraryTab === 'local' && <LocalVaultSection />}
        {libraryTab === 'history' && <HistoryTab />}
      </div>
    </div>
  )
}
