import { useUIStore } from '../../stores/uiStore'
import { HomeView } from './HomeView'
import { SearchPlaceholder } from './SearchPlaceholder'
import { LibraryPlaceholder } from './LibraryPlaceholder'
import { StudioPlaceholder } from './StudioPlaceholder'
import { SettingsView } from './SettingsView'
import { AnimatePresence, FadeSlide } from '../ui'

export function MainContentView() {
  const activeTab = useUIStore((s) => s.activeTab)

  const renderView = () => {
    switch (activeTab) {
      case 'home':
        return <HomeView />
      case 'search':
        return <SearchPlaceholder />
      case 'library':
        return <LibraryPlaceholder />
      case 'settings':
        return <SettingsView />
      case 'visualizer':
        return <StudioPlaceholder />
      default:
        return <HomeView />
    }
  }

  return (
    <AnimatePresence>
      <FadeSlide key={activeTab} className="h-full">
        {renderView()}
      </FadeSlide>
    </AnimatePresence>
  )
}
