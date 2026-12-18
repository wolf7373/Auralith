import { useUIStore, type LibraryTab } from '../../stores/uiStore'
import { navigateTo } from '../../utils/hashRouter'
import { FilterChips, type FilterChipOption } from './FilterChips'
import { LibraryHeader } from '../library/LibraryHeader'
import { LibraryOverview } from '../library/LibraryOverview'
import { PlaylistsTab } from '../library/PlaylistsTab'
import { LikedSongsTab } from '../library/LikedSongsTab'
import { LocalVaultSection } from '../library/LocalVaultSection'
import { HistoryTab } from '../library/HistoryTab'

const CHIPS: FilterChipOption<LibraryTab>[] = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked songs' },
  { id: 'local', label: 'Local files' },
  { id: 'history', label: 'History' },
]

/** Library: big header with live numbers, the sliding filter pills, then the overview ("All") or one part of the library. */
export function LibraryView() {
  const libraryTab = useUIStore((s) => s.libraryTab)
  const setLibraryTab = useUIStore((s) => s.setLibraryTab)

  const show = (tab: LibraryTab) => {
    setLibraryTab(tab)
    navigateTo('library', { libraryTab: tab })
  }

  return (
    <div className="pt-6 md:pt-10 pb-12 px-4 md:px-8 max-w-5xl mx-auto space-y-7">
      <LibraryHeader />
      <FilterChips<LibraryTab> label="Show in library" options={CHIPS} value={libraryTab} onChange={show} />
      {libraryTab === 'all' && <LibraryOverview onShow={show} />}
      {libraryTab === 'playlists' && <PlaylistsTab />}
      {libraryTab === 'liked' && <LikedSongsTab />}
      {libraryTab === 'local' && <LocalVaultSection />}
      {libraryTab === 'history' && <HistoryTab />}
    </div>
  )
}
