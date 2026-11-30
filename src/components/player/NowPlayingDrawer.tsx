import { useState, useRef, lazy, Suspense } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { Seekbar } from './Seekbar'
import { NowPlayingTransport } from './NowPlayingTransport'
import { NowPlayingStageToggle } from './NowPlayingStageToggle'
import { NowPlayingTitleRow } from './NowPlayingTitleRow'
import { NowPlayingPanelTabs, type NowPlayingPanel } from './NowPlayingPanelTabs'
import { SleepTimerControl } from './SleepTimerControl'
import { ShareTrackButton } from './ShareTrackButton'
import { SwipeableMediaCard } from '../ui/SwipeableMediaCard'
import { SwipeHintBanner } from '../ui/SwipeHintBanner'
import { BackgroundPlaybackNote } from './BackgroundPlaybackNote'
import { ChevronDown } from '../ui'
import { trackBadge } from '../../utils/trackBadge'
// Direct import, not the ui barrel: vaul (+ radix) then loads with this lazy chunk, not in the first-load bundle.
import { Drawer } from '../ui/Drawer'

const LyricsView = lazy(() => import('./LyricsView').then((m) => ({ default: m.LyricsView })))
const Queue = lazy(() => import('./Queue').then((m) => ({ default: m.Queue })))

interface NowPlayingDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

/**
 * Mobile Now Playing sheet (Stitch). Lyrics / Up next open in the bottom card and take the cover's place,
 * so the video anchor is never in a long scroll (the video is drawn over the sheet and follows the anchor).
 */
export function NowPlayingDrawer({ open, onOpenChange, isVideoMode, onToggleVideoMode }: NowPlayingDrawerProps) {
  const [panel, setPanel] = useState<NowPlayingPanel | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const queue = useQueueStore((s) => s.queue)
  const currentIndex = useQueueStore((s) => s.currentIndex)
  const prevTrack = currentIndex > 0 ? queue[currentIndex - 1] ?? null : null
  const nextTrack = currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] ?? null : null
  const isYouTube = currentTrack?.sourceType === 'youtube'
  const badge = currentTrack ? trackBadge(currentTrack, vault) : null
  const source = !badge ? 'Nothing yet' : badge === 'YT' ? 'YouTube' : badge === 'Local' ? 'Your files' : `Your files, ${badge}`

  const togglePlay = () => {
    const ps = usePlayerStore.getState()
    if (ps.isPlaying) ps.pause()
    else void ps.play()
  }
  const handleNext = () => {
    const nextT = useQueueStore.getState().next(true)
    if (nextT) void playTrack(nextT)
  }
  const handlePrevious = () => {
    const res = useQueueStore.getState().smartPrevious(usePlayerStore.getState().currentTime)
    if (res.action === 'play' && res.track) void playTrack(res.track)
  }
  const selectStage = (mode: 'art' | 'video') => {
    setPanel(null)
    if ((mode === 'video') !== isVideoMode) onToggleVideoMode()
  }
  const selectPanel = (next: NowPlayingPanel) => {
    setPanel((p) => (p === next ? null : next))
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className="flex flex-col items-center max-w-md mx-auto select-none gap-4 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-2">
        {/* The mobile nav bar (z 40) sits over the sheet's bottom edge: the bottom padding keeps the last card reachable. */}
        <BackgroundPlaybackNote className="w-full text-left" />
        <div className="w-full grid grid-cols-[44px_1fr_44px] items-center">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-11 h-11 rounded-full bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close Now Playing"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-center min-w-0">
            <p className="text-label text-[var(--text-muted)]">Playing from</p>
            <p className="text-subtitle text-[var(--text-primary)] truncate">{source}</p>
          </div>
        </div>

        <NowPlayingStageToggle isVideoMode={isVideoMode} isYouTube={isYouTube} isMediaShown={panel === null} onSelect={selectStage} />

        {panel === null && (
          <>
            <SwipeHintBanner />
            <SwipeableMediaCard
              currentTrack={currentTrack}
              prevTrack={prevTrack}
              nextTrack={nextTrack}
              isVideoMode={isVideoMode}
              isYouTube={isYouTube}
              onNext={handleNext}
              onPrevious={handlePrevious}
              onTogglePlay={togglePlay}
            />
          </>
        )}

        <NowPlayingTitleRow track={currentTrack} />
        <Seekbar variant="stacked" />
        <NowPlayingTransport isPlaying={isPlaying} hasTrack={Boolean(currentTrack)} onTogglePlay={togglePlay} onNext={handleNext} onPrevious={handlePrevious} />

        <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center rounded-2xl bg-[var(--bg-low)] p-1.5">
          <div className="flex justify-start"><SleepTimerControl variant="row" /></div>
          <span aria-hidden className="w-px h-6 bg-[var(--border-subtle)]" />
          <div className="flex justify-end"><ShareTrackButton track={currentTrack} /></div>
        </div>

        <section ref={panelRef} aria-label="Lyrics and up next" className="w-full rounded-3xl bg-[var(--bg-surface)] p-2 scroll-mb-4">
          <NowPlayingPanelTabs active={panel} onSelect={selectPanel} />
          {panel && (
            <div className="mt-2 h-[52dvh] rounded-2xl overflow-hidden bg-[var(--bg-low)]">
              <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading...</div>}>
                {panel === 'lyrics' ? <LyricsView showHeader={false} variant="spotify" /> : <Queue />}
              </Suspense>
            </div>
          )}
        </section>
      </div>
    </Drawer>
  )
}
