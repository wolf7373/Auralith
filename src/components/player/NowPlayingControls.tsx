import { Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, PressScale } from '../ui'
import type { NowPlayingTab } from './NowPlayingVisual'

interface NowPlayingControlsProps {
  isPlaying: boolean
  hasTrack: boolean
  activeTab: NowPlayingTab
  onTogglePlay: () => void
  onNext: () => void
  onSelectTab: (tab: NowPlayingTab) => void
}

export function NowPlayingControls({
  isPlaying,
  hasTrack,
  activeTab,
  onTogglePlay,
  onNext,
  onSelectTab,
}: NowPlayingControlsProps) {
  return (
    <div className="space-y-3 w-full">
      {/* Controls Row: Shuffle, Previous, Play/Pause, Next, Repeat */}
      <div className="flex items-center justify-center gap-4 w-full">
        <button
          type="button"
          disabled
          className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed"
          title="Shuffle (Phase 5)"
        >
          <Shuffle className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled
          className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed"
          title="Previous (Phase 5)"
        >
          <SkipBack className="w-4 h-4" />
        </button>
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
        <button
          type="button"
          disabled
          className="w-10 h-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-muted)] opacity-40 cursor-not-allowed"
          title="Repeat (Phase 5)"
        >
          <Repeat className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Tabs: Video, Cover, Vinyl, Lyrics */}
      <div className="flex items-center justify-center gap-1 p-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs w-fit mx-auto">
        {(['video', 'cover', 'vinyl', 'lyrics'] as NowPlayingTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onSelectTab(tab)}
            className={`px-3 py-1.5 min-h-[36px] rounded-xl font-medium capitalize transition-colors cursor-pointer ${
              activeTab === tab
                ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  )
}
