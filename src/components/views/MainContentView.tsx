import { useUIStore } from '../../stores/uiStore'
import { HomeView } from './HomeView'
import { SearchPlaceholder } from './SearchPlaceholder'
import { LibraryPlaceholder } from './LibraryPlaceholder'
import { StudioPlaceholder } from './StudioPlaceholder'

export function MainContentView() {
  const activeTab = useUIStore((s) => s.activeTab)

  switch (activeTab) {
    case 'home':
      return <HomeView />
    case 'search':
      return <SearchPlaceholder />
    case 'library':
      return <LibraryPlaceholder />
    case 'visualizer':
      return <StudioPlaceholder />
    default:
      return <HomeView />
  }
}

