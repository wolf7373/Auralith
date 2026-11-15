import { Play, Pause, SkipForward, SkipBack, PressScale } from '../ui'
import { ShuffleButton } from './ShuffleButton'
import { RepeatButton } from './RepeatButton'
import { SleepTimerControl } from './SleepTimerControl'

export type NowPlayingDrawerTab = 'media' | 'lyrics' | 'queue'

interface NowPlayingControlsProps {
  isPlaying: boolean
  hasTrack: boolean
  activeTab: NowPlayingDrawerTab
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  onSelectTab: (tab: NowPlayingDrawerTab) => void
}

export function NowPlayingControls({
  isPlaying,
  hasTrack,
  activeTab,
  onTogglePlay,
  onNext,
  onPrevious,
  onSelectTab,
}: NowPlayingControlsProps) {
  const tabs: { id: NowPlayingDrawerTab; label: string }[] = [
    { id: 'media', label: 'Cover/Video' },
    { id: 'lyrics', label: 'Lyrics' },
    { id: 'queue', label: 'Up next' },
  ]

  return (
    <div className="space-y-3 w-full">
      {/* Controls Row: Shuffle, Previous, Play/Pause, Next, Repeat */}
      <div className="flex items-center justify-center gap-3 w-full">
        <ShuffleButton className="w-10 h-10 min-h-[44px] min-w-[44px]" />

        <PressScale>
          <button
            type="button"
            onClick={onPrevious}
            disabled={!hasTrack}
            className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            title="Previous"
            aria-label="Previous track"
          >
            <SkipBack className="w-4 h-4" />
          </button>
        </PressScale>

        <PressScale>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasTrack}
            className="w-14 h-14 min-h-[44px] min-w-[44px] rounded-full bg-[var(--text-primary)] text-[var(--bg-base)] flex items-center justify-center shadow-[0_0_20px_rgba(255,92,138,0.4)] cursor-pointer disabled:opacity-40"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
          </button>
        </PressScale>

        <PressScale>
          <button
            type="button"
            onClick={onNext}
            className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </PressScale>

        <RepeatButton className="w-10 h-10 min-h-[44px] min-w-[44px]" />
      </div>

      {/* Segmented Tabs: Cover/Video | Lyrics | Up next */}
      <div className="flex items-center justify-between gap-1 p-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-2xl w-full">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-glow)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Sleep Timer */}
      <div className="flex items-center justify-center pt-1">
        <SleepTimerControl />
      </div>
    </div>
  )
}
