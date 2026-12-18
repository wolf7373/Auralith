import { memo } from 'react'
import { Play, GripVertical, ChevronUp, ChevronDown, Trash2, Heart, MoreVertical, Dropdown, type DropdownItem } from '../ui'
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
  const liked = useLibraryStore((s) => s.likedTrackIds.includes(track.id))

  const menuItems: DropdownItem[] = [
    ...(onMoveUp ? [{ key: 'up', icon: <ChevronUp className="w-3.5 h-3.5" />, label: 'Move up', onClick: onMoveUp }] : []),
    ...(onMoveDown ? [{ key: 'down', icon: <ChevronDown className="w-3.5 h-3.5" />, label: 'Move down', onClick: onMoveDown }] : []),
    {
      key: 'like',
      icon: <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current text-[var(--like)]' : ''}`} />,
      label: liked ? 'Unlike' : 'Like',
      onClick: () => useLibraryStore.getState().toggleLike(track),
    },
    ...(onRemove ? [{ key: 'remove', icon: <Trash2 className="w-3.5 h-3.5 text-[var(--color-danger)]" />, label: 'Remove from queue', onClick: onRemove }] : []),
  ]

  return (
    <div
      role="listitem"
      draggable={isDraggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={onPlay}
      className={`relative group flex items-center gap-2 px-2 py-1.5 rounded-xl border overflow-hidden cursor-pointer text-xs transition-colors ${
        isDragging
          ? 'opacity-40 border-[var(--aura-1)] bg-[var(--color-primary-tint)]'
          : offlineUnplayable
          ? 'opacity-60 hover:bg-[var(--bg-surface)] focus-within:bg-[var(--bg-surface)] border-transparent'
          : 'hover:bg-[var(--bg-surface)] focus-within:bg-[var(--bg-surface)] border-transparent hover:border-[var(--border-subtle)]'
      }`}
      style={{ contentVisibility: 'auto', containIntrinsicSize: '48px' }}
    >
      {showDragHandle && (
        <span
          className="text-[var(--text-muted)] opacity-75 [@media(hover:hover)]:absolute [@media(hover:hover)]:left-1 [@media(hover:hover)]:z-10 [@media(hover:hover)]:bg-[var(--bg-surface)]/95 [@media(hover:hover)]:rounded-md [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 cursor-grab active:cursor-grabbing p-0.5 touch-none transition-opacity"
          title="Drag to reorder"
          onPointerDown={onDragHandlePointerDown}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="w-3 h-3" />
        </span>
      )}

      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center border border-[var(--border-subtle)] shadow-sm">
        <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="sm" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
        <div className="flex items-center gap-1.5 min-w-0">
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
          {offlineUnplayable && (
            <span
              data-testid="badge-needs-internet"
              className="text-[9px] font-medium px-1.5 rounded-full bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/25 flex-shrink-0"
            >
              Needs internet
            </span>
          )}
        </div>
      </div>

      {/* Desktop: hover/focus-within gradient overlay (Play, Remove, More). Touch: More button inline. */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1 flex-shrink-0 [@media(hover:hover)]:absolute [@media(hover:hover)]:right-1.5 [@media(hover:hover)]:inset-y-0 [@media(hover:hover)]:pl-8 [@media(hover:hover)]:bg-gradient-to-l [@media(hover:hover)]:from-[var(--bg-surface)] [@media(hover:hover)]:via-[var(--bg-surface)]/95 [@media(hover:hover)]:to-transparent [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-focus-within:pointer-events-auto transition-opacity"
      >
        <button
          type="button"
          onClick={onPlay}
          className="hidden [@media(hover:hover)]:flex w-6 h-6 rounded-full bg-[var(--text-primary)] items-center justify-center text-[var(--on-accent)] hover:scale-105 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          aria-label={`Play ${track.title}`}
        >
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="hidden [@media(hover:hover)]:flex w-6 h-6 rounded-full items-center justify-center text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--bg-glass-strong)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            title="Remove from queue"
            aria-label="Remove from queue"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
        <Dropdown items={menuItems}>
          <button
            type="button"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            aria-label="More queue actions"
            title="More"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
        </Dropdown>
      </div>
    </div>
  )
})
