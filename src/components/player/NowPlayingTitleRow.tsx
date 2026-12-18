import { useState } from 'react'
import type { Track } from '../../types'
import { ListPlus, PressScale } from '../ui'
import { LikeButton } from './LikeButton'
import { NowPlayingHeadline } from './NowPlayingHeadline'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'

interface NowPlayingTitleRowProps {
  track: Track | null
  /** 'lg': mobile size. 'md': desktop Now Playing page. */
  size?: 'lg' | 'md'
}

/** Desktop Now Playing: the big title and artist, with like and add-to-playlist beside them. */
export function NowPlayingTitleRow({ track, size = 'lg' }: NowPlayingTitleRowProps) {
  const [playlistOpen, setPlaylistOpen] = useState(false)

  return (
    <div className="w-full flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <NowPlayingHeadline track={track} size={size} />
      </div>

      {track && (
        <div className="flex items-center gap-2 shrink-0 pt-0.5">
          <LikeButton track={track} className="w-11 h-11 glass border border-[var(--border-subtle)]" />
          <PressScale>
            <button
              type="button"
              onClick={() => setPlaylistOpen(true)}
              className="w-11 h-11 rounded-full glass border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--color-primary-soft)] cursor-pointer transition-colors"
              aria-label="Add to playlist"
              title="Add to playlist"
            >
              <ListPlus className="w-5 h-5" />
            </button>
          </PressScale>
        </div>
      )}
      {playlistOpen && <AddToPlaylistModal open={playlistOpen} track={track} onClose={() => setPlaylistOpen(false)} />}
    </div>
  )
}
