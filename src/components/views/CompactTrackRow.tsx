import type { ReactNode } from 'react'
import type { Track } from '../../types'
import { TrackArtwork } from '../player/TrackArtwork'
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

/** Stitch list row: art, title, artist, duration + real source badge, trailing actions. */
export function CompactTrackRow({ track, badge, onPlay, meta, trailing, isActive = false }: CompactTrackRowProps) {
  return (
    <div
      className={`group flex items-center gap-3 pl-2 pr-1 py-2 rounded-2xl transition-colors ${
        isActive ? 'bg-[var(--color-primary-tint)]' : 'bg-[var(--bg-low)] hover:bg-[var(--bg-surface)]'
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Play ${track.title}`}
        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
      >
        <span className="w-12 h-12 shrink-0 rounded-md overflow-hidden bg-[var(--bg-elevated)]">
          <TrackArtwork key={track.id} track={track} alt="" iconSize="sm" />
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
