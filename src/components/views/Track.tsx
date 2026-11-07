import { memo, useState } from 'react'
import type { Track as TrackType } from '../../types'
import { cleanArtistName } from '../../utils/cleanArtist'
import { Play, HoverLift, PressScale, Dropdown, MoreVertical, Plus, Heart, ListPlus } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { useLibraryStore } from '../../stores/libraryStore'
import { isOnline } from '../../services/network/onlineStatus'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '--:--'
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

interface TrackProps {
  track: TrackType
  index: number
  isActive?: boolean
  isPlaying?: boolean
  onPlay: (track: TrackType) => void
  onAddToQueue?: (track: TrackType) => void
  onPlayNext?: (track: TrackType) => void
}

export const Track = memo(function Track({
  track,
  index,
  isActive = false,
  onPlay,
  onAddToQueue,
  onPlayNext,
}: TrackProps) {
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false)
  const isLiked = useLibraryStore((s) => s.likedTrackIds.includes(track.id))
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const menuItems = [
    {
      key: 'like-toggle',
      icon: <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current text-[var(--color-primary)]' : ''}`} />,
      label: isLiked ? 'Unlike' : 'Like',
      onClick: () => toggleLike(track),
    },
    {
      key: 'add-playlist',
      icon: <ListPlus className="w-3.5 h-3.5 text-[var(--color-primary)]" />,
      label: 'Add to playlist',
      onClick: () => setIsPlaylistModalOpen(true),
    },
    ...(onPlayNext
      ? [
          {
            key: 'play-next',
            icon: <Play className="w-3.5 h-3.5" />,
            label: 'Play next',
            onClick: () => onPlayNext(track),
          },
        ]
      : []),
    ...(onAddToQueue
      ? [
          {
            key: 'add-queue',
            icon: <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />,
            label: 'Add to queue',
            onClick: () => onAddToQueue(track),
          },
        ]
      : []),
  ]

  const durStr = formatDuration(track.duration)

  const offlineUnplayable = !isOnline() && track.sourceType !== 'local'

  return (
    <HoverLift>
      <div
        onClick={() => onPlay(track)}
        className={`flex items-center gap-4 px-4 py-3 rounded-2xl transition-colors cursor-pointer select-none group ${
          isActive
            ? 'bg-[var(--accent-glow-subtle)] border border-[var(--color-primary)]/30'
            : offlineUnplayable
            ? 'bg-white/[0.02] opacity-60 border border-[var(--border-subtle)]'
            : 'bg-white/[0.03] hover:bg-white/[0.07] border border-[var(--border-subtle)]'
        }`}
      >
        <span className="w-6 text-center text-xs tabular-nums text-[var(--text-secondary)]">
          {index + 1}
        </span>
        <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-center overflow-hidden shadow-sm">
          <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="sm" />
        </div>
        <div className="flex-1 min-w-0">
          <p
            className={`text-sm font-medium truncate ${
              isActive ? 'text-[var(--color-primary)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-2 truncate">
            <p className="text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
            {offlineUnplayable && (
              <span
                data-testid="badge-needs-internet"
                className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20 flex-shrink-0"
              >
                Needs internet
              </span>
            )}
          </div>
        </div>

        {durStr && (
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] hidden sm:inline-block">
            {durStr}
          </span>
        )}

        {menuItems.length > 0 && (
          <div onClick={(e) => e.stopPropagation()}>
            <Dropdown items={menuItems} trigger={['click']}>
              <button
                type="button"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={`Options for ${track.title}`}
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </Dropdown>
          </div>
        )}

        <PressScale>
          <button
            type="button"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-neutral-300 hover:text-white"
            aria-label={`Play ${track.title}`}
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </button>
        </PressScale>
      </div>
      {isPlaylistModalOpen && (
        <AddToPlaylistModal
          open={isPlaylistModalOpen}
          track={track}
          onClose={() => setIsPlaylistModalOpen(false)}
        />
      )}
    </HoverLift>
  )
})

// Backwards compatibility alias
export const TrackRow = Track
