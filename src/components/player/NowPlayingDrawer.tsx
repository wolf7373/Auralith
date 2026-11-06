import { useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { Seekbar } from './Seekbar'
import { NowPlayingVisual, type NowPlayingTab } from './NowPlayingVisual'
import { NowPlayingControls } from './NowPlayingControls'
import { Drawer, Video, VideoOff, Heart, PressScale } from '../ui'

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
  const [activeTab, setActiveTab] = useState<NowPlayingTab>(isVideoMode ? 'video' : 'cover')
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const play = usePlayerStore((s) => s.play)
  const pause = usePlayerStore((s) => s.pause)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const likedTrackIds = useLibraryStore((s) => s.likedTrackIds)
  const setLikedTrackIds = useLibraryStore((s) => s.setLikedTrackIds)

  const isLiked = currentTrack ? likedTrackIds.includes(currentTrack.id) : false
  const handleToggleLike = () => {
    if (!currentTrack) return
    if (isLiked) {
      setLikedTrackIds(likedTrackIds.filter((id) => id !== currentTrack.id))
    } else {
      setLikedTrackIds([...likedTrackIds, currentTrack.id])
    }
  }

  const handleNext = () => {
    const nextTrack = useQueueStore.getState().next(true)
    if (nextTrack) void playTrack(nextTrack)
  }

  const handlePrevious = () => {
    const res = useQueueStore.getState().smartPrevious(currentTime)
    if (res.action === 'play' && res.track) void playTrack(res.track)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className="flex flex-col items-center justify-between max-h-[88dvh] overflow-y-auto text-center max-w-md mx-auto select-none space-y-3 p-4 pb-[calc(env(safe-area-inset-bottom,16px)+16px)] relative">
        {/* Top Header: PLAYING FROM + Video Toggle */}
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
              onClick={() => {
                onToggleVideoMode()
                setActiveTab(isVideoMode ? 'cover' : 'video')
              }}
              className="min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors"
              aria-label="Toggle Video Mode"
            >
              {isVideoMode ? <Video className="w-4 h-4 text-[var(--color-primary)]" /> : <VideoOff className="w-4 h-4" />}
              <span>{isVideoMode ? 'Audio Art' : 'Video'}</span>
            </button>
          </PressScale>
        </div>

        {/* Visualizer / Artwork / 16:9 Video Area */}
        <NowPlayingVisual activeTab={activeTab} currentTrack={currentTrack} isPlaying={isPlaying} />

        {/* Track Title + Heart */}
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
              onClick={handleToggleLike}
              className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
              aria-label={isLiked ? 'Unlike song' : 'Like song'}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current text-[var(--color-primary)]' : ''}`} />
            </button>
          </PressScale>
        </div>

        {/* Wavy Seekbar */}
        <div className="w-full px-1">
          <Seekbar />
        </div>

        {/* Controls Row & 4 Tabs (Video, Cover, Vinyl, Lyrics) */}
        <NowPlayingControls
          isPlaying={isPlaying}
          hasTrack={!!currentTrack}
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
