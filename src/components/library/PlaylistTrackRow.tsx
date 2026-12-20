import { memo } from 'react'
import { Play, GripVertical, ChevronUp, ChevronDown, Trash2, EqualizerIcon } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { isOnline } from '../../services/network/onlineStatus'
import type { Track } from '../../types'

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '--:--'
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

interface PlaylistTrackRowProps {
  track: Track
  index: number
  isMissing?: boolean
  /** This song is the one playing: aura border, like the Search and Library rows. */
  active?: boolean
  isPlaying?: boolean
  onPlay: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove?: () => void
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
}

const arrowBtnCls =
  'w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass)] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--text-muted)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]'

export const PlaylistTrackRow = memo(function PlaylistTrackRow({
  track, index, isMissing = false, active = false, isPlaying = false,
  onPlay, onMoveUp, onMoveDown, onRemove, onDragStart, onDragOver, onDrop,
}: PlaylistTrackRowProps) {
  const offlineUnplayable = !isOnline() && track.sourceType !== 'local'
  const overlayBg = active
    ? '[@media(hover:hover)]:from-[var(--bg-surface)] [@media(hover:hover)]:via-[var(--bg-surface)]/95'
    : '[@media(hover:hover)]:from-[var(--bg-elevated)] [@media(hover:hover)]:via-[var(--bg-elevated)]/95'

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onPlay}
      className={`relative group flex items-center gap-3 px-3 py-2 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer select-none text-sm ${
        active
          ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)]/50 shadow-[0_16px_40px_-26px_var(--aura-1)]'
          : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] hover:bg-[var(--bg-glass-strong)] hover:border-[var(--border-hover)]'
      } ${offlineUnplayable ? 'opacity-60' : ''}`}
    >
      <span
        className="hidden sm:block text-[var(--text-muted)] opacity-40 group-hover:opacity-100 cursor-grab active:cursor-grabbing p-0.5"
        title="Drag to reorder"
        onClick={(e) => e.stopPropagation()}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </span>

      <span className={`w-6 flex items-center justify-center font-display text-sm font-bold tabular-nums ${active ? 'text-[var(--aura-1)]' : 'text-[var(--text-muted)]'}`}>
        {active ? <EqualizerIcon isPlaying={isPlaying} /> : index + 1}
      </span>

      <div className="w-12 h-12 rounded-xl overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center">
        <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="sm" />
      </div>

      <div className="flex-1 min-w-0 pr-2">
        <div className="flex items-center gap-2">
          <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
          {isMissing && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--color-danger)]/20 text-[var(--color-danger)] border border-[var(--color-danger)]/30 flex-shrink-0">
              File missing
            </span>
          )}
          {offlineUnplayable && (
            <span data-testid="badge-needs-internet" className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--warning)]/20 text-[var(--warning)] border border-[var(--warning)]/30 flex-shrink-0">
              Needs internet
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
      </div>

      <span className="w-14 text-right text-xs font-mono tabular-nums text-[var(--text-muted)] hidden sm:inline-block flex-shrink-0">
        {formatDuration(track.duration)}
      </span>

      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex items-center gap-1 flex-shrink-0 [@media(hover:hover)]:absolute [@media(hover:hover)]:right-2 [@media(hover:hover)]:inset-y-1 [@media(hover:hover)]:pl-8 [@media(hover:hover)]:rounded-r-xl [@media(hover:hover)]:bg-gradient-to-l ${overlayBg} [@media(hover:hover)]:to-transparent [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-focus-within:pointer-events-auto transition-opacity`}
      >
        <button type="button" disabled={!onMoveUp} onClick={() => onMoveUp?.()} className={arrowBtnCls} title="Move up" aria-label="Move up">
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button type="button" disabled={!onMoveDown} onClick={() => onMoveDown?.()} className={arrowBtnCls} title="Move down" aria-label="Move down">
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--bg-glass)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            title="Remove from playlist"
            aria-label="Remove from playlist"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onPlay}
          className="w-8 h-8 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          aria-label={`Play ${track.title}`}
        >
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </button>
      </div>
    </div>
  )
})
