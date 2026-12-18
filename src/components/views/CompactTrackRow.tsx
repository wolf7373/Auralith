import type { ReactNode } from 'react'
import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'
import { LocalCover } from './LocalCover'
import { getTrackArtwork } from '../../utils/trackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { formatClock } from '../../utils/trackBadge'

interface CompactTrackRowProps {
  track: Track
  badge: string
  onPlay: () => void
  meta?: string
  trailing?: ReactNode
  isActive?: boolean
}

/** Glass list row (66 px high, the history list counts on it): art, title, artist, duration + real source badge, trailing actions. */
export function CompactTrackRow({ track, badge, onPlay, meta, trailing, isActive = false }: CompactTrackRowProps) {
  return (
    <div
      className={`group flex items-center gap-3 pl-2 pr-1 py-2 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-200 ${
        isActive
          ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)]/50 shadow-[0_16px_40px_-26px_var(--aura-1)]'
          : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] hover:bg-[var(--bg-glass-strong)] hover:border-[var(--border-hover)]'
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Play ${track.title}`}
        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
      >
        <span className="relative w-12 h-12 shrink-0 rounded-xl overflow-hidden bg-[var(--bg-elevated)]">
          {getTrackArtwork(track) ? <TrackArtwork key={track.id} track={track} alt="" iconSize="sm" /> : <LocalCover track={track} small />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-semibold truncate ${isActive ? 'text-[var(--color-primary-soft)]' : 'text-[var(--text-primary)]'}`}>
            {track.title}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] min-w-0">
            <span className="truncate">{cleanArtistName(track.artist)}</span>
            <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{meta ?? formatClock(track.duration)}</span>
            <span
              className={`shrink-0 px-1.5 rounded text-[11px] font-semibold leading-4 ${
                badge === 'YT'
                  ? 'bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)]'
                  : 'bg-[var(--accent-primary)]/20 text-[var(--accent-secondary)]'
              }`}
            >
              {badge}
            </span>
          </span>
        </span>
      </button>
      {trailing}
    </div>
  )
}
