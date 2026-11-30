import { useState } from 'react'
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { ListPlus, PressScale } from '../ui'
import { LikeButton } from './LikeButton'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'
import { cleanArtistName } from '../../utils/cleanArtist'
import { trackBadge } from '../../utils/trackBadge'

interface NowPlayingTitleRowProps {
  track: Track | null
  /** 'lg': mobile sheet headline. 'md': desktop Now Playing page. */
  size?: 'lg' | 'md'
}

/** Title + real source chip (YT, or the local file format), artist, like and add-to-playlist. */
export function NowPlayingTitleRow({ track, size = 'lg' }: NowPlayingTitleRowProps) {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const badge = track ? trackBadge(track, vault) : null

  return (
    <div className="w-full flex items-center justify-between gap-3 text-left">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className={`${size === 'lg' ? 'text-headline' : 'text-title'} font-extrabold text-[var(--text-primary)] truncate`}>
            {track?.title || 'No Track Playing'}
          </h2>
          {badge && (
            <span
              className={`shrink-0 px-2 py-0.5 rounded-md text-label font-semibold ${
                badge === 'YT'
                  ? 'bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)]'
                  : 'bg-[var(--bg-highest)] text-[var(--accent-secondary)]'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
        <p className="text-sm text-[var(--text-secondary)] truncate mt-0.5">
          {track ? cleanArtistName(track.artist) : 'Ready to play'}
        </p>
      </div>

      {track && (
        <div className="flex items-center gap-2 shrink-0">
          <LikeButton track={track} className="w-12 h-12 bg-[var(--bg-surface)]" />
          <PressScale>
            <button
              type="button"
              onClick={() => setPlaylistOpen(true)}
              className="w-12 h-12 rounded-full bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--color-primary-soft)] cursor-pointer transition-colors"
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
