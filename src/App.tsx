import { useState, lazy, Suspense } from 'react'
import { AppConfigProvider, ToastContainer } from './components/ui'
import { Sidebar } from './components/sidebar/Sidebar'
import { Dock } from './components/dock/Dock'
import { PlayerBar } from './components/player/PlayerBar'
import { MiniPlayer } from './components/player/MiniPlayer'
import { MobileNavBar } from './components/navigation/MobileNavBar'
import { MobileHeader } from './components/navigation/MobileHeader'
import { OfflineBanner } from './components/layout/OfflineBanner'
import { AppLifecycle } from './components/layout/AppLifecycle'
import { PlaybackErrorBanner } from './components/player/PlaybackErrorBanner'
import { AuraStage } from './stage/AuraStage'
import { MainContentView } from './components/views/MainContentView'
import { VideoPositionController } from './components/player/VideoPositionController'
import { useMobileVideoPreference } from './hooks/useMobileVideoPreference'
import { useHashSync, navigateTo } from './utils/hashRouter'
import { usePlayerStore } from './stores/playerStore'
import { useUIStore } from './stores/uiStore'

const NowPlayingDrawer = lazy(() =>
  import('./components/player/NowPlayingDrawer').then((m) => ({ default: m.NowPlayingDrawer }))
)

export function App() {
  useHashSync()
  const isNowPlayingRoute = useUIStore((s) => s.activeTab) === 'now-playing'
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const [isVideoMode, setIsVideoMode] = useMobileVideoPreference()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const toggleVideoMode = () => setIsVideoMode((prev) => !prev)

  const handleOpenNowPlaying = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) navigateTo('now-playing')
    else setIsDrawerOpen(true)
  }

  return (
    <AppConfigProvider>
      <div className="flex flex-col h-dvh w-screen overflow-hidden bg-transparent text-[var(--text-primary)] font-sans antialiased relative">
        <OfflineBanner />
        <PlaybackErrorBanner />
        <VideoPositionController isVideoMode={isVideoMode} />
        <AuraStage />
        <MobileHeader />

        <div className="np-hide flex flex-1 min-h-0 overflow-hidden">
          <div className="hidden md:flex flex-shrink-0 min-h-0"><Sidebar /></div>
          <main className="flex-1 min-h-0 overflow-y-auto bg-transparent relative focus:outline-none" tabIndex={-1} aria-label="Main View">
            <MainContentView isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} />
          </main>
          {currentTrack && !isNowPlayingRoute && (
            <div className="hidden md:flex flex-shrink-0 min-h-0">
              <Dock isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} />
            </div>
          )}
        </div>

        {currentTrack && !isNowPlayingRoute && (
          <div data-bottom-player="" className="np-hide flex-shrink-0">
            <PlayerBar isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} onOpenNowPlaying={handleOpenNowPlaying} />
            <MiniPlayer onOpenNowPlaying={handleOpenNowPlaying} isDrawerOpen={isDrawerOpen} />
          </div>
        )}

        <MobileNavBar />
        <ToastContainer />
        <AppLifecycle />
        {isDrawerOpen && (
          <Suspense fallback={null}>
            <NowPlayingDrawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen} isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} />
          </Suspense>
        )}
      </div>
    </AppConfigProvider>
  )
}

export default App
