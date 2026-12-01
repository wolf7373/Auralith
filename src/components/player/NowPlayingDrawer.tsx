import { useState, useRef, useEffect, lazy, Suspense } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { useStageFlags } from '../../stage/stageState'
import { Seekbar } from './Seekbar'
import { NowPlayingTransport } from './NowPlayingTransport'
import { NowPlayingHeadline } from './NowPlayingHeadline'
import { NowPlayingActions } from './NowPlayingActions'
import { NowPlayingPanelTabs, type NowPlayingPanel } from './NowPlayingPanelTabs'
import { MonolithCard } from './MonolithCard'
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
 * Mobile Now Playing (UI v2): an immersive sheet over the aura stage. The glass slab (or the video) on top, the big
 * title, the seek line, the glass transport dock and the action row. Lyrics / Up next open in the bottom card and take
 * the slab's place, so the video anchor is never in a long scroll (the video is drawn over the sheet and follows it).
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
  const setNpOpen = useStageFlags((s) => s.setNpOpen)
  const prevTrack = currentIndex > 0 ? queue[currentIndex - 1] ?? null : null
  const nextTrack = currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] ?? null : null
  const isYouTube = currentTrack?.sourceType === 'youtube'
  const showsVideo = isVideoMode && isYouTube
  const badge = currentTrack ? trackBadge(currentTrack, vault) : null
  const source = !badge ? 'Nothing yet' : badge === 'YT' ? 'YouTube' : badge === 'Local' ? 'Your files' : `Your files, ${badge}`

  useEffect(() => {
    setNpOpen(open)
    return () => setNpOpen(false)
  }, [open, setNpOpen])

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
  const toggleVideo = () => {
    // With Lyrics / Up next open the video is hidden: the button then only brings it back.
    const panelHidesVideo = panel !== null && showsVideo
    setPanel(null)
    if (!panelHidesVideo) onToggleVideoMode()
  }
  const selectPanel = (next: NowPlayingPanel) => {
    setPanel((p) => (p === next ? null : next))
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} variant="immersive">
      <div className="flex flex-col items-center max-w-md mx-auto select-none gap-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        <BackgroundPlaybackNote className="w-full text-left" />
        <div className="w-full grid grid-cols-[44px_1fr_44px] items-center">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-11 h-11 rounded-full glass border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            aria-label="Close Now Playing"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-center min-w-0">
            <p className="text-label text-[var(--text-secondary)]">Playing from</p>
            <p className="text-subtitle text-[var(--text-primary)] truncate">{source}</p>
          </div>
        </div>

        {panel === null && (
          <>
            <SwipeHintBanner />
            {showsVideo ? (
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
            ) : (
              <MonolithCard
                track={currentTrack}
                isPlaying={isPlaying}
                hasPrev={Boolean(prevTrack)}
                hasNext={Boolean(nextTrack)}
                onNext={handleNext}
                onPrevious={handlePrevious}
                onTogglePlay={togglePlay}
              />
            )}
          </>
        )}

        <NowPlayingHeadline track={currentTrack} />
        <Seekbar variant="stacked" />
        <NowPlayingTransport isPlaying={isPlaying} hasTrack={Boolean(currentTrack)} onTogglePlay={togglePlay} onNext={handleNext} onPrevious={handlePrevious} />
        <NowPlayingActions track={currentTrack} isYouTube={isYouTube} isVideoShown={showsVideo && panel === null} onToggleVideo={toggleVideo} />

        <section ref={panelRef} aria-label="Lyrics and up next" className="w-full rounded-3xl glass border border-[var(--border-subtle)] p-2 scroll-mb-4">
          <NowPlayingPanelTabs active={panel} onSelect={selectPanel} />
          {panel && (
            <div className="mt-2 h-[52dvh] rounded-2xl overflow-hidden bg-[var(--bg-glass-strong)]">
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
