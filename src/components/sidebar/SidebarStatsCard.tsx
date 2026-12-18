import { useLibraryStore } from '../../stores/libraryStore'
import { useUIStore, type LibraryTab } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { Heart, HardDrive } from '../ui'

/** Compact library summary card anchored at the bottom of the desktop sidebar. */
export function SidebarStatsCard() {
  const likedCount = useLibraryStore((s) => s.likedTrackIds.length)
  const localCount = useLibraryStore((s) => s.localTracks.length)
  const setActiveTab = useUIStore((s) => s.setActiveTab)
  const setLibraryTab = useUIStore((s) => s.setLibraryTab)

  const openSection = (section: LibraryTab) => {
    setActiveTab('library')
    setLibraryTab(section)
    navigateTo('library', { libraryTab: section })
  }

  return (
    <div className="p-3 flex-shrink-0">
      <div className="rounded-2xl glass border border-[var(--border-subtle)] p-1.5 space-y-0.5">
        <button
          type="button"
          onClick={() => openSection('liked')}
          className="w-full min-h-[44px] px-2.5 rounded-xl flex items-center justify-between text-xs hover:bg-[var(--bg-glass-strong)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Heart className="w-3.5 h-3.5 text-[var(--aura-1)]" />
            Liked Songs
          </span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{likedCount}</span>
        </button>

        <button
          type="button"
          onClick={() => openSection('local')}
          className="w-full min-h-[44px] px-2.5 rounded-xl flex items-center justify-between text-xs hover:bg-[var(--bg-glass-strong)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
            <HardDrive className="w-3.5 h-3.5 text-[var(--aura-2)]" />
            My Files
          </span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{localCount}</span>
        </button>
      </div>
    </div>
  )
}
