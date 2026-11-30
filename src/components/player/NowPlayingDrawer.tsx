import { useState, lazy, Suspense } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { Seekbar } from './Seekbar'
import { NowPlayingControls, type NowPlayingDrawerTab } from './NowPlayingControls'
import { SwipeableMediaCard } from '../ui/SwipeableMediaCard'
import { SwipeHintBanner } from '../ui/SwipeHintBanner'
import { BackgroundPlaybackNote } from './BackgroundPlaybackNote'
import { Video, VideoOff, Heart, PressScale } from '../ui'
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

export function NowPlayingDrawer({
  open,
  onOpenChange,
  isVideoMode,
  onToggleVideoMode,
}: NowPlayingDrawerProps) {
  const [activeTab, setActiveTab] = useState<NowPlayingDrawerTab>('media')
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const isLiked = useLibraryStore((s) => (currentTrack ? s.isLiked(currentTrack.id) : false))

  const queue = useQueueStore((s) => s.queue)
  const currentIndex = useQueueStore((s) => s.currentIndex)
  const prevTrack = currentIndex > 0 ? queue[currentIndex - 1] ?? null : null
  const nextTrack = currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] ?? null : null

  const handleNext = () => {
    const nextT = useQueueStore.getState().next(true)
    if (nextT) void playTrack(nextT)
  }

  const handlePrevious = () => {
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) void playTrack(res.track)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className="flex flex-col items-center justify-between max-h-[88dvh] overflow-y-auto text-center max-w-md mx-auto select-none space-y-3 p-4 pb-[calc(env(safe-area-inset-bottom,16px)+16px)] relative">
        <BackgroundPlaybackNote className="w-full text-left" />
        <div className="w-full flex items-center justify-between px-1 pt-1">
          <div className="text-left space-y-0.5">
            <p className="text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
              PLAYING FROM
            </p>
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              {currentTrack?.sourceType === 'youtube' ? 'YouTube Stream' : 'Your Mix'}
            </p>
          </div>
          <PressScale>
            <button
              type="button"
              onClick={onToggleVideoMode}
              className="min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors"
              aria-label="Toggle Video Mode"
            >
              {isVideoMode ? <Video className="w-4 h-4 text-[var(--color-primary)]" /> : <VideoOff className="w-4 h-4" />}
              <span>{isVideoMode ? 'Audio Art' : 'Video'}</span>
            </button>
          </PressScale>
        </div>

        {activeTab === 'media' && (
          <>
            <SwipeHintBanner />
            <SwipeableMediaCard
              currentTrack={currentTrack}
              prevTrack={prevTrack}
              nextTrack={nextTrack}
              isVideoMode={isVideoMode}
              isYouTube={Boolean(currentTrack?.sourceType === 'youtube')}
              onNext={handleNext}
              onPrevious={handlePrevious}
              onTogglePlay={() => (isPlaying ? pause() : void play())}
            />
            <div className="w-full flex items-center justify-between px-1">
              <div className="text-left min-w-0 flex-1 pr-3">
                <h2 className="text-base font-bold text-[var(--text-primary)] truncate">
                  {currentTrack?.title || 'No Track Playing'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {currentTrack?.artist || 'Ready to play'}
                </p>
              </div>
              <PressScale>
                <button
                  type="button"
                  onClick={() => currentTrack && toggleLike(currentTrack)}
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                  aria-label={isLiked ? 'Unlike song' : 'Like song'}
                >
                  <Heart className={`w-5 h-5 ${isLiked ? 'fill-current text-[var(--color-primary)]' : ''}`} />
                </button>
              </PressScale>
            </div>
            <div className="w-full px-1">
              <Seekbar />
            </div>
          </>
        )}

        {activeTab === 'lyrics' && (
          <div className="w-full h-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading lyrics...</div>}>
              <LyricsView showHeader={false} variant="spotify" />
            </Suspense>
          </div>
        )}

        {activeTab === 'queue' && (
          <div className="w-full h-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading queue...</div>}>
              <Queue />
            </Suspense>
          </div>
        )}

        <NowPlayingControls
          isPlaying={isPlaying}
          hasTrack={Boolean(currentTrack)}
          activeTab={activeTab}
          onTogglePlay={() => (isPlaying ? pause() : void play())}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onSelectTab={setActiveTab}
        />
      </div>
    </Drawer>
  )
}
