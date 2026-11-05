import { memo } from 'react'
import { Play, GripVertical } from '../ui'
import { TrackArtwork } from './TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import type { Track } from '../../types'

interface QueueTrackItemProps {
  track: Track
  onPlay: () => void
  showDragHandle?: boolean
}

export const QueueTrackItem = memo(function QueueTrackItem({ track, onPlay, showDragHandle = false }: QueueTrackItemProps) {
  return (
    <div
      onClick={onPlay}
      className="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-[var(--bg-elevated)] border border-transparent hover:border-[var(--border-subtle)] cursor-pointer text-xs transition-colors"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '48px' }}
    >
      {showDragHandle && (
        <span
          className="text-[var(--text-muted)] opacity-60 group-hover:opacity-100 cursor-grab"
          title="Reorder (Phase 5)"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </span>
      )}
      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center border border-[var(--border-subtle)] shadow-sm">
        <TrackArtwork
          key={track.id}
          track={track}
          alt={track.title}
          iconSize="sm"
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
        <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
      </div>
      <button
        type="button"
        className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
        aria-label={`Play ${track.title}`}
      >
        <Play className="w-3 h-3 fill-current ml-0.5" />
      </button>
    </div>
  )
})
