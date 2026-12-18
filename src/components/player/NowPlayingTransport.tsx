import { Play, Pause, SkipForward, SkipBack, PressScale } from '../ui'
import { ShuffleButton } from './ShuffleButton'
import { RepeatButton } from './RepeatButton'

interface NowPlayingTransportProps {
  isPlaying: boolean
  hasTrack: boolean
  onTogglePlay: () => void
  onNext: () => void
  onPrevious: () => void
  /** 'lg': mobile sheet (floating glass dock, Chalk play button in the aura glow). 'md': desktop Now Playing page. */
  size?: 'lg' | 'md'
}

const SIZES = {
  lg: {
    play: 'w-[68px] h-[68px]',
    playIcon: 'w-7 h-7',
    skip: 'w-12 h-12',
    skipIcon: 'w-6 h-6',
    side: 'w-11 h-11',
    sideIcon: 'w-5 h-5',
    gap: 'justify-between glass rounded-full border border-[var(--border-subtle)] px-2 py-2 shadow-[var(--shadow-card)]',
  },
  md: { play: 'w-14 h-14', playIcon: 'w-6 h-6', skip: 'w-11 h-11', skipIcon: 'w-5 h-5', side: 'w-11 h-11', sideIcon: 'w-4 h-4', gap: 'justify-center gap-5' },
}

/** Shuffle, previous, play/pause (Chalk, glowing in the song's aura), next, repeat. */
export function NowPlayingTransport({ isPlaying, hasTrack, onTogglePlay, onNext, onPrevious, size = 'lg' }: NowPlayingTransportProps) {
  const s = SIZES[size]
  const skipClass = `${s.skip} min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--color-primary-soft)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]`

  return (
    <div className={`flex items-center w-full ${s.gap}`}>
      <ShuffleButton className={`${s.side} min-h-[44px] min-w-[44px]`} iconClassName={s.sideIcon} />

      <PressScale>
        <button type="button" onClick={onPrevious} disabled={!hasTrack} className={skipClass} title="Previous" aria-label="Previous track">
          <SkipBack className={`${s.skipIcon} fill-current`} />
        </button>
      </PressScale>

      <PressScale>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!hasTrack}
          className={`${s.play} rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[0_0_38px_-4px_var(--aura-1)] hover:brightness-110 cursor-pointer disabled:opacity-40 disabled:shadow-none transition outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]`}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className={`${s.playIcon} fill-current`} /> : <Play className={`${s.playIcon} fill-current ml-1`} />}
        </button>
      </PressScale>

      <PressScale>
        <button type="button" onClick={onNext} disabled={!hasTrack} className={skipClass} title="Next" aria-label="Next track">
          <SkipForward className={`${s.skipIcon} fill-current`} />
        </button>
      </PressScale>

      <RepeatButton className={`${s.side} min-h-[44px] min-w-[44px]`} iconClassName={s.sideIcon} />
    </div>
  )
}
