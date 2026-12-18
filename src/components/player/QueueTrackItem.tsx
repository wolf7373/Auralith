import { memo } from 'react'
import { Play, GripVertical, ChevronUp, ChevronDown, Trash2, Heart } from '../ui'
import { TrackArtwork } from './TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { useLibraryStore } from '../../stores/libraryStore'
import { isOnline } from '../../services/network/onlineStatus'
import type { Track } from '../../types'

interface QueueTrackItemProps {
  track: Track
  onPlay: () => void
  showDragHandle?: boolean
  isDraggable?: boolean
  isDragging?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
  onDragEnd?: () => void
  onDragHandlePointerDown?: (e: React.PointerEvent) => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove?: () => void
}

export const QueueTrackItem = memo(function QueueTrackItem({
  track,
  onPlay,
  showDragHandle = false,
  isDraggable = false,
  isDragging = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onDragHandlePointerDown,
  onMoveUp,
  onMoveDown,
  onRemove,
}: QueueTrackItemProps) {
  const offlineUnplayable = !isOnline() && track.sourceType !== 'local'

  return (
    <div
      role="listitem"
      draggable={isDraggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={onPlay}
      className={`group flex items-center gap-2.5 p-2 rounded-2xl border cursor-pointer text-xs transition-all ${
        isDragging
          ? 'opacity-40 border-[var(--aura-1)] bg-[var(--color-primary-tint)]'
          : offlineUnplayable
          ? 'opacity-60 hover:bg-[var(--bg-glass)] border-transparent'
          : 'hover:bg-[var(--bg-glass)] border-transparent hover:border-[var(--border-subtle)]'
      }`}
      style={{ contentVisibility: 'auto', containIntrinsicSize: '48px' }}
    >
      {showDragHandle && (
        <span
          className="text-[var(--text-muted)] opacity-50 group-hover:opacity-100 cursor-grab active:cursor-grabbing p-1 touch-none"
          title="Drag to reorder"
          onPointerDown={onDragHandlePointerDown}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </span>
      )}

      <div className="w-10 h-10 rounded-xl overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center border border-[var(--border-subtle)] shadow-sm">
        <TrackArtwork
          key={track.id}
          track={track}
          alt={track.title}
          iconSize="sm"
        />
      </div>

      <div className="flex-1 min-w-0 pr-1">
        <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
        <div className="flex items-center gap-1.5 truncate">
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
          {offlineUnplayable && (
            <span
              data-testid="badge-needs-internet"
              className="text-[9px] font-medium px-1.5 py-0.2 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/25 flex-shrink-0"
            >
              Needs internet
            </span>
          )}
        </div>
      </div>

      {/* Row Action Buttons: Move Up, Move Down, Remove, Play */}
      <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
        {onMoveUp && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onMoveUp() }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]"
            title="Move up"
            aria-label="Move up in queue"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        )}
        {onMoveDown && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onMoveDown() }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)]"
            title="Move down"
            aria-label="Move down in queue"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onRemove() }}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--bg-glass-strong)]"
            title="Remove from queue"
            aria-label="Remove from queue"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); useLibraryStore.getState().toggleLike(track) }}
          className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--aura-1)]"
          title="Like or Unlike"
          aria-label="Like or Unlike track"
        >
          <Heart className="w-3 h-3 hover:fill-current" />
        </button>
        <button
          type="button"
          className="w-6 h-6 rounded-full bg-[var(--text-primary)] flex items-center justify-center text-[var(--on-accent)] hover:scale-105"
          aria-label={`Play ${track.title}`}
        >
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </button>
      </div>
    </div>
  )
})
