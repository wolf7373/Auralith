import { lazy, Suspense, useEffect } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { HomeView } from './HomeView'
import { AnimatePresence, FadeSlide } from '../ui'

const SearchView = lazy(() => import('./SearchView').then((m) => ({ default: m.SearchView })))
const SettingsView = lazy(() => import('./SettingsView').then((m) => ({ default: m.SettingsView })))
const loadNowPlayingView = () => import('./NowPlayingView')
const NowPlayingView = lazy(() => loadNowPlayingView().then((m) => ({ default: m.NowPlayingView })))
const LibraryView = lazy(() => import('./LibraryView').then((m) => ({ default: m.LibraryView })))
const PlaylistView = lazy(() => import('./PlaylistView').then((m) => ({ default: m.PlaylistView })))
const StudioView = lazy(() => import('../studio/StudioView').then((m) => ({ default: m.StudioView })))

interface MainContentViewProps {
  isVideoMode?: boolean
  onToggleVideoMode?: () => void
}

function ViewFallback() {
  return (
    <div className="p-8 space-y-4 animate-pulse select-none">
      <div className="h-6 w-48 bg-[var(--bg-glass)] rounded-xl" />
      <div className="h-4 w-64 bg-[var(--bg-glass)] rounded-xl" />
      <div className="h-48 w-full bg-[var(--bg-glass)] rounded-3xl" />
    </div>
  )
}

export function MainContentView({ isVideoMode = false, onToggleVideoMode = () => {} }: MainContentViewProps) {
  const activeTab = useUIStore((s) => s.activeTab)

  // Load the now-playing route while idle: once a song plays, the video search fills every connection to
  // this origin and the route's chunk (dev: its module graph) waits behind it, leaving the page boxless.
  useEffect(() => {
    if (typeof window.requestIdleCallback !== 'function') return
    const id = window.requestIdleCallback(() => void loadNowPlayingView(), { timeout: 5000 })
    return () => window.cancelIdleCallback(id)
  }, [])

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
        return <StudioView />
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
