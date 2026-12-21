import { useRef, useState } from 'react'
import type { SpotifyImportTrack } from '../../services/search/types'
import { useLibraryStore } from '../../stores/libraryStore'
import { useQueueStore } from '../../stores/queueStore'
import { Dropdown, Heart, ListPlus, MoreVertical, Music, Play, Plus, toast, type DropdownItem } from '../ui'
import { LikeButton } from '../player/LikeButton'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'
import { spotifyImportTrackToTrack, useVisibleRowThumb } from './useSpotifyImport'

interface SpotifyImportRowProps {
  track: SpotifyImportTrack
  index: number
  isResolving: boolean
  isNotFound: boolean
  thumb?: string
  onPlay: (track: SpotifyImportTrack) => void
  onVisible?: (track: SpotifyImportTrack, signal: AbortSignal) => void
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function SpotifyImportRow({
  track,
  index,
  isResolving,
  isNotFound,
  thumb,
  onPlay,
  onVisible,
}: SpotifyImportRowProps) {
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const trackObj = spotifyImportTrackToTrack(track, thumb)
  const liked = useLibraryStore((s) => s.likedTrackIds.includes(trackObj.id))
  const safeThumb = trackObj.thumbnailUrl
  useVisibleRowThumb(rowRef, track, Boolean(safeThumb), onVisible)

  const menuItems: DropdownItem[] = [
    {
      key: 'play-next',
      icon: <Play className="w-3.5 h-3.5" />,
      label: 'Play next',
      onClick: () => {
        useQueueStore.getState().playNext(trackObj)
        toast.success(`Playing "${trackObj.title}" next`)
      },
    },
    {
      key: 'add-queue',
      icon: <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />,
      label: 'Add to queue',
      onClick: () => {
        useQueueStore.getState().addToQueue(trackObj)
        toast.success(`Added "${trackObj.title}" to queue`)
      },
    },
    {
      key: 'add-playlist',
      icon: <ListPlus className="w-3.5 h-3.5 text-[var(--color-primary)]" />,
      label: 'Add to playlist',
      onClick: () => setIsPlaylistModalOpen(true),
    },
    {
      key: 'like',
      icon: <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current text-[var(--like)]' : ''}`} />,
      label: liked ? 'Unlike' : 'Like',
      onClick: () => useLibraryStore.getState().toggleLike(trackObj),
    },
  ]

  return (
    <>
      <div
        ref={rowRef}
        onClick={() => !isResolving && onPlay(track)}
        style={{ contentVisibility: 'auto', containIntrinsicSize: '56px' }}
        className={`p-2.5 rounded-xl flex items-center justify-between gap-2 border transition-colors cursor-pointer ${
          isNotFound
            ? 'bg-[var(--color-danger)]/5 border-[var(--color-danger)]/20 opacity-60'
            : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border-transparent hover:border-[var(--border-subtle)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="w-6 text-center text-xs font-mono text-[var(--text-muted)] flex-shrink-0">
            {isResolving ? (
              <div className="w-3.5 h-3.5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mx-auto" />
            ) : (
              index + 1
            )}
          </span>
          {safeThumb ? (
            <img
              src={safeThumb}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              className="w-10 h-10 rounded-lg object-cover flex-shrink-0 bg-[var(--bg-base)]"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center flex-shrink-0 text-[var(--text-muted)]">
              <Music className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{track.title}</p>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{track.artist}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          {isNotFound && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-danger)]/15 text-[var(--color-danger)] border border-[var(--color-danger)]/30 mr-1">
              Not found
            </span>
          )}
          <span className="text-xs font-mono text-[var(--text-muted)] mr-1">{formatDuration(track.duration)}</span>
          <LikeButton track={trackObj} size="sm" />
          <Dropdown items={menuItems}>
            <button
              type="button"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-highest)] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
              aria-label={`Options for ${track.title}`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </Dropdown>
        </div>
      </div>

      {isPlaylistModalOpen && (
        <AddToPlaylistModal open={isPlaylistModalOpen} track={trackObj} onClose={() => setIsPlaylistModalOpen(false)} />
      )}
    </>
  )
}
