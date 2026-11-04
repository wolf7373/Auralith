import { useState } from 'react'
import { AppConfigProvider } from './components/ui'
import { Sidebar } from './components/sidebar/Sidebar'
import { Dock } from './components/dock/Dock'
import { PlayerBar } from './components/player/PlayerBar'
import { MiniPlayer } from './components/player/MiniPlayer'
import { NowPlayingDrawer } from './components/player/NowPlayingDrawer'
import { MobileNavBar } from './components/navigation/MobileNavBar'
import { MobileHeader } from './components/navigation/MobileHeader'
import { AmbientBackground } from './components/layout/AmbientBackground'
import { MainContentView } from './components/views/MainContentView'
import { useMobileVideoPreference } from './hooks/useMobileVideoPreference'
import { useHashSync } from './utils/hashRouter'
import { usePlayerStore } from './stores/playerStore'

export function App() {
  useHashSync()
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const [isVideoMode, setIsVideoMode] = useMobileVideoPreference()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const toggleVideoMode = () => setIsVideoMode((prev) => !prev)

  return (
    <AppConfigProvider>
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)] font-sans antialiased relative">
        <AmbientBackground />
        <MobileHeader />

        <div className="flex flex-1 min-h-0 overflow-hidden">
          <div className="hidden md:flex flex-shrink-0 min-h-0"><Sidebar /></div>
          <main className="flex-1 min-h-0 overflow-y-auto bg-transparent relative focus:outline-none" tabIndex={-1} aria-label="Main View">
            <MainContentView />
          </main>
          <div className="hidden md:flex flex-shrink-0 min-h-0">
            <Dock isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} />
          </div>
        </div>

        {currentTrack && (
          <div className="flex-shrink-0 transition-all duration-300 ease-out transform translate-y-0 opacity-100">
            <PlayerBar isVideoMode={isVideoMode} onToggleVideoMode={toggleVideoMode} onOpenNowPlaying={() => setIsDrawerOpen(true)} />
            <MiniPlayer onOpenNowPlaying={() => setIsDrawerOpen(true)} />
          </div>
        )}

        <MobileNavBar />
        {isDrawerOpen && (
          <NowPlayingDrawer
            open={isDrawerOpen}
            onOpenChange={setIsDrawerOpen}
            isVideoMode={isVideoMode}
            onToggleVideoMode={toggleVideoMode}
          />
        )}
      </div>
    </AppConfigProvider>
  )
}

export default App
