import { useState, useEffect } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { useUIStore } from '../../stores/uiStore'
import { extractDominantColor } from '../../utils/colorExtractor'
import { colorTokens } from '../../styles/tokens'
import { navigateTo, parseHash } from '../../utils/hashRouter'
import { ArrowLeft } from '../ui'
import { NowPlayingLeftColumn } from './NowPlayingLeftColumn'
import { NowPlayingRightColumn } from './NowPlayingRightColumn'
import { NowPlayingLyricsFocusView } from './NowPlayingLyricsFocusView'
import { BackgroundPlaybackNote } from '../player/BackgroundPlaybackNote'

const DEFAULT_COLOR = colorTokens.accentGlow

export function NowPlayingView({ isVideoMode, onToggleVideoMode }: { isVideoMode: boolean; onToggleVideoMode: () => void }) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const { playTrack, currentTime } = usePlayerStore.getState()
  const { queue, currentIndex } = useQueueStore()
  const prevTrack = currentIndex > 0 ? queue[currentIndex - 1] ?? null : null
  const nextTrack = currentIndex >= 0 && currentIndex < queue.length - 1 ? queue[currentIndex + 1] ?? null : null

  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const isLiked = useLibraryStore((s) => (currentTrack ? s.isLiked(currentTrack.id) : false))
  const isLowTier = useUIStore((s) => s.performanceTier === 'low')

  const [activeColor, setActiveColor] = useState<string>(DEFAULT_COLOR)
  const [rightTab, setRightTab] = useState<'lyrics' | 'queue'>('lyrics')
  const [isFocusMode, setIsFocusMode] = useState<boolean>(() => typeof window !== 'undefined' && parseHash(window.location.hash).focus === 'lyrics')

  useEffect(() => {
    const handleHash = () => {
      const parsed = parseHash(window.location.hash)
      setIsFocusMode(parsed.tab === 'now-playing' && parsed.focus === 'lyrics')
    }
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  useEffect(() => {
    if (isLowTier || !currentTrack?.thumbnailUrl) {
      setActiveColor(DEFAULT_COLOR)
      return
    }
    let cancelled = false
    extractDominantColor(currentTrack.thumbnailUrl).then((c) => { if (!cancelled) setActiveColor(c) })
    return () => { cancelled = true }
  }, [currentTrack?.thumbnailUrl, isLowTier])

  const handleNext = () => {
    const nextT = useQueueStore.getState().next(true)
    if (nextT) void playTrack(nextT)
  }

  const handlePrevious = () => {
    if (currentIndex > 0 && queue[currentIndex - 1]) {
      const prevT = queue[currentIndex - 1]!
      useQueueStore.getState().setCurrentIndex(currentIndex - 1)
      void playTrack(prevT)
      return
    }
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) void playTrack(res.track)
  }

  const handleTogglePlay = () => {
    const ps = usePlayerStore.getState()
    if (ps.isPlaying) {
      ps.pause()
    } else {
      if (ps.currentTrack) void ps.play()
      usePlayerStore.setState({ isPlaying: true, status: 'playing' })
    }
  }

  const bgStyle = isLowTier
    ? { backgroundColor: 'var(--bg-base)' }
    : {
        background: `radial-gradient(120% 90% at 50% -10%, ${activeColor}40 0%, var(--bg-base) 80%)`,
        transition: 'background 600ms ease-out',
      }

  if (isFocusMode) {
    return (
      <div className="h-full flex flex-col min-h-0 select-none" style={bgStyle}>
        <NowPlayingLyricsFocusView
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          isLiked={isLiked}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onToggleLike={() => currentTrack && toggleLike(currentTrack)}
          onExitFocus={() => navigateTo('now-playing')}
        />
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col p-6 max-w-7xl mx-auto min-h-0 select-none space-y-4 w-full" style={bgStyle}>
      <div className="flex items-center justify-between flex-shrink-0">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? window.history.back() : navigateTo('home'))}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-bold tracking-wider uppercase text-[var(--text-muted)]">NOW PLAYING</span>
        <div className="w-16" />
      </div>
      <BackgroundPlaybackNote className="flex-shrink-0" />

      <div className="grid grid-cols-1 lg:grid-cols-[45%_55%] gap-6 flex-1 min-h-0">
        <NowPlayingLeftColumn
          currentTrack={currentTrack}
          prevTrack={prevTrack}
          nextTrack={nextTrack}
          isPlaying={isPlaying}
          isLiked={isLiked}
          isVideoMode={isVideoMode}
          isYouTube={Boolean(currentTrack?.sourceType === 'youtube')}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onToggleLike={() => currentTrack && toggleLike(currentTrack)}
          onToggleVideoMode={onToggleVideoMode}
          onOpenQueueTab={() => setRightTab('queue')}
        />
        <div id="now-playing-right-panel" className="w-full flex flex-col min-h-0">
          <NowPlayingRightColumn
            activeTab={rightTab}
            onTabChange={setRightTab}
            onToggleFocus={() => navigateTo('now-playing', { focus: 'lyrics' })}
            isFocusMode={false}
          />
        </div>
      </div>
    </div>
  )
}
