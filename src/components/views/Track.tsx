import { memo, useState } from 'react'
import type { Track as TrackType } from '../../types'
import { cleanArtistName } from '../../utils/cleanArtist'
import { formatClock, trackBadge } from '../../utils/trackBadge'
import { Play, Dropdown, MoreVertical, Plus, ListPlus, EqualizerIcon } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { getTrackArtwork } from '../../utils/trackArtwork'
import { LocalCover } from './LocalCover'
import { LikeButton } from '../player/LikeButton'
import { useLibraryStore } from '../../stores/libraryStore'
import { isOnline } from '../../services/network/onlineStatus'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'

interface TrackProps {
  track: TrackType
  index: number
  isActive?: boolean
  isPlaying?: boolean
  onPlay: (track: TrackType) => void
  onAddToQueue?: (track: TrackType) => void
  onPlayNext?: (track: TrackType) => void
}

/**
 * Glass result row: art with the real source badge (YT, or the saved file's format), title, artist and length,
 * heart and a menu. A tap anywhere on the card plays; the art + text area is also the keyboard "Play" button.
 */
export const Track = memo(function Track({ track, isActive = false, isPlaying = false, onPlay, onAddToQueue, onPlayNext }: TrackProps) {
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false)
  // A string, so the card only re-renders when its own badge changes.
  const badge = useLibraryStore((s) => trackBadge(track, s.localVaultMeta))

  const menuItems = [
    {
      key: 'add-playlist',
      icon: <ListPlus className="w-3.5 h-3.5 text-[var(--color-primary)]" />,
      label: 'Add to playlist',
      onClick: () => setIsPlaylistModalOpen(true),
    },
    ...(onPlayNext ? [{ key: 'play-next', icon: <Play className="w-3.5 h-3.5" />, label: 'Play next', onClick: () => onPlayNext(track) }] : []),
    ...(onAddToQueue ? [{ key: 'add-queue', icon: <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />, label: 'Add to queue', onClick: () => onAddToQueue(track) }] : []),
  ]

  const offlineUnplayable = !isOnline() && track.sourceType !== 'local'
  const isYouTube = badge === 'YT'

  return (
    <>
      <div
        onClick={() => onPlay(track)}
        className={`group flex items-center gap-1 pl-2 pr-1 py-2 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer select-none ${
          isActive
            ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)]/50 shadow-[0_16px_40px_-26px_var(--aura-1)]'
            : offlineUnplayable
              ? 'bg-[var(--bg-glass)] border-transparent opacity-60'
              : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] hover:bg-[var(--bg-glass-strong)] hover:border-[var(--border-hover)]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onPlay(track)
          }}
          aria-label={`Play ${track.title}`}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-xl"
        >
          <span className="relative w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-[var(--bg-elevated)]">
            {getTrackArtwork(track) ? <TrackArtwork key={track.id} track={track} alt="" iconSize="sm" /> : <LocalCover track={track} small />}
            <span
              className={`absolute bottom-1 right-1 px-1.5 rounded-md text-[10px] font-bold leading-4 ${
                isYouTube ? 'bg-[var(--color-primary)] text-[var(--on-accent)]' : 'bg-[var(--accent-secondary)] text-[var(--on-accent)]'
              }`}
            >
              {badge}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={`flex items-center gap-1.5 text-sm font-semibold min-w-0 ${isActive ? 'text-[var(--color-primary-soft)]' : 'text-[var(--text-primary)]'}`}>
              {isActive && <EqualizerIcon isPlaying={isPlaying} />}
              <span className="truncate">{track.title}</span>
            </span>
            <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] min-w-0">
              <span className="truncate">{cleanArtistName(track.artist)}</span>
              {track.duration > 0 && <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{formatClock(track.duration)}</span>}
              {offlineUnplayable && (
                <span
                  data-testid="badge-needs-internet"
                  className="shrink-0 px-1.5 rounded text-[10px] font-medium leading-4 bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)]"
                >
                  Needs internet
                </span>
              )}
            </span>
          </span>
        </button>

        <LikeButton track={track} size="sm" />

        <div onClick={(e) => e.stopPropagation()}>
          <Dropdown items={menuItems}>
            <button
              type="button"
              className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-highest)] transition-colors cursor-pointer"
              aria-label={`Options for ${track.title}`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </Dropdown>
        </div>
      </div>
      {/* Outside the card: clicks in the modal (a portal) still bubble through React and must not play the song. */}
      {isPlaylistModalOpen && <AddToPlaylistModal open={isPlaylistModalOpen} track={track} onClose={() => setIsPlaylistModalOpen(false)} />}
    </>
  )
})

// Backwards compatibility alias
export const TrackRow = Track
