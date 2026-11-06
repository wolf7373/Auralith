import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { navigateTo } from '../../utils/hashRouter'
import { ArrowLeft } from '../ui'
import { NowPlayingLeftColumn } from './NowPlayingLeftColumn'
import { NowPlayingRightColumn } from './NowPlayingRightColumn'

interface NowPlayingViewProps {
  isVideoMode: boolean
  onToggleVideoMode: () => void
}

export function NowPlayingView({ isVideoMode, onToggleVideoMode }: NowPlayingViewProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const likedTrackIds = useLibraryStore((s) => s.likedTrackIds)
  const setLikedTrackIds = useLibraryStore((s) => s.setLikedTrackIds)

  const currentTime = usePlayerStore((s) => s.currentTime)
  const isYouTube = currentTrack?.sourceType === 'youtube'
  const isLiked = currentTrack ? likedTrackIds.includes(currentTrack.id) : false

  const handleToggleLike = () => {
    if (!currentTrack) return
    if (isLiked) setLikedTrackIds(likedTrackIds.filter((id) => id !== currentTrack.id))
    else setLikedTrackIds([...likedTrackIds, currentTrack.id])
  }

  const handleNext = () => {
    const nextTrack = useQueueStore.getState().next(true)
    if (nextTrack) void playTrack(nextTrack)
  }

  const handlePrevious = () => {
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) void playTrack(res.track)
  }

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back()
    } else {
      navigateTo('home')
    }
  }

  return (
    <div className="h-full flex flex-col p-6 max-w-7xl mx-auto min-h-0 select-none space-y-4">
      {/* Top Bar with Back Button */}
      <div className="flex items-center justify-between flex-shrink-0">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-bold tracking-wider uppercase text-[var(--text-muted)]">
          NOW PLAYING
        </span>
        <div className="w-16" />
      </div>

      {/* Main Grid: Left (Media + Player Controls) & Right (Lyrics / Queue Tabs) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 flex-1 min-h-0">
        <NowPlayingLeftColumn
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          isLiked={isLiked}
          isVideoMode={isVideoMode}
          isYouTube={Boolean(isYouTube)}
          onTogglePlay={() => (isPlaying ? pause() : void play())}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onToggleLike={handleToggleLike}
          onToggleVideoMode={onToggleVideoMode}
        />
        <div id="now-playing-right-panel" className="w-full lg:w-[380px] lg:min-w-[340px] flex flex-col min-h-0">
          <NowPlayingRightColumn />
        </div>
      </div>
    </div>
  )
}
