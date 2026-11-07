import { memo } from 'react'
import { Play, GripVertical, ChevronUp, ChevronDown, Trash2 } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { isOnline } from '../../services/network/onlineStatus'
import type { Track } from '../../types'

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '--:--'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

interface PlaylistTrackRowProps {
  track: Track
  index: number
  isMissing?: boolean
  onPlay: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove?: () => void
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
}

export const PlaylistTrackRow = memo(function PlaylistTrackRow({
  track,
  index,
  isMissing = false,
  onPlay,
  onMoveUp,
  onMoveDown,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
}: PlaylistTrackRowProps) {
  const offlineUnplayable = !isOnline() && track.sourceType !== 'local'

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onPlay}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer select-none text-xs ${
        offlineUnplayable ? 'opacity-60' : ''
      }`}
    >
      <span
        className="text-[var(--text-muted)] opacity-40 group-hover:opacity-100 cursor-grab active:cursor-grabbing p-0.5"
        title="Drag to reorder"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </span>

      <span className="w-5 text-center text-xs tabular-nums text-[var(--text-secondary)]">
        {index + 1}
      </span>

      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-center">
        <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="sm" />
      </div>

      <div className="flex-1 min-w-0 pr-2">
        <div className="flex items-center gap-2">
          <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
          {isMissing && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex-shrink-0">
              File missing
            </span>
          )}
          {offlineUnplayable && (
            <span
              data-testid="badge-needs-internet"
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex-shrink-0"
            >
              Needs internet
            </span>
          )}
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
      </div>

      <span className="text-xs font-mono text-[var(--text-muted)] hidden sm:inline-block pr-2">
        {formatDuration(track.duration)}
      </span>

      <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        {onMoveUp && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onMoveUp()
            }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/10"
            title="Move up"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        )}
        {onMoveDown && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onMoveDown()
            }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/10"
            title="Move down"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-400/10"
            title="Remove from playlist"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
          aria-label={`Play ${track.title}`}
        >
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </button>
      </div>
    </div>
  )
})

