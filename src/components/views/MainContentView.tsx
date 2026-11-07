import { lazy, Suspense } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { HomeView } from './HomeView'
import { AnimatePresence, FadeSlide } from '../ui'

const SearchView = lazy(() => import('./SearchView').then((m) => ({ default: m.SearchView })))
const SettingsView = lazy(() => import('./SettingsView').then((m) => ({ default: m.SettingsView })))
const NowPlayingView = lazy(() => import('./NowPlayingView').then((m) => ({ default: m.NowPlayingView })))
const LibraryView = lazy(() => import('./LibraryView').then((m) => ({ default: m.LibraryView })))
const PlaylistView = lazy(() => import('./PlaylistView').then((m) => ({ default: m.PlaylistView })))
const StudioPlaceholder = lazy(() => import('./StudioPlaceholder').then((m) => ({ default: m.StudioPlaceholder })))

interface MainContentViewProps {
  isVideoMode?: boolean
  onToggleVideoMode?: () => void
}

function ViewFallback() {
  return (
    <div className="p-8 space-y-4 animate-pulse select-none">
      <div className="h-6 w-48 bg-white/5 rounded-xl" />
      <div className="h-4 w-64 bg-white/5 rounded-xl" />
      <div className="h-48 w-full bg-white/5 rounded-3xl" />
    </div>
  )
}

export function MainContentView({ isVideoMode = false, onToggleVideoMode = () => {} }: MainContentViewProps) {
  const activeTab = useUIStore((s) => s.activeTab)

  const renderView = () => {
    switch (activeTab) {
      case 'home':
        return <HomeView />
      case 'search':
        return <SearchView />
      case 'library':
        return <LibraryView />
      case 'playlist':
        return <PlaylistView />
      case 'settings':
        return <SettingsView />
      case 'visualizer':
        return <StudioPlaceholder />
      case 'now-playing':
        return <NowPlayingView isVideoMode={isVideoMode} onToggleVideoMode={onToggleVideoMode} />
      default:
        return <HomeView />
    }
  }

  return (
    <AnimatePresence>
      <FadeSlide key={activeTab} className="h-full">
        <Suspense fallback={<ViewFallback />}>
          {renderView()}
        </Suspense>
      </FadeSlide>
    </AnimatePresence>
  )
}
