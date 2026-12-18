import type { Playlist } from '../../stores/libraryTypes'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { navigateTo } from '../../utils/hashRouter'
import { Music, Play, Plus } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'

/** Cover from the playlist's own songs: a 2x2 grid when it has 4 or more, else the first song's art. */
export function PlaylistCover({ playlist }: { playlist: Playlist }) {
  const tracks = (playlist.tracks ?? []).filter((t) => !t.deletedAt).slice(0, 4).map(snapshotToTrack)
  const first = tracks[0]
  if (!first) {
    return (
      <span className="w-full h-full flex items-center justify-center bg-[linear-gradient(140deg,var(--aura-1),var(--aura-3)_60%,var(--bg-base))] text-[var(--text-primary)]">
        <Music className="w-10 h-10 opacity-80" />
      </span>
    )
  }
  if (tracks.length < 4) return <TrackArtwork key={first.id} track={first} alt="" iconSize="md" />
  return (
    <span className="grid grid-cols-2 grid-rows-2 w-full h-full">
      {tracks.map((t) => (
        <span key={t.id} className="relative overflow-hidden">
          <TrackArtwork track={t} alt="" iconSize="sm" />
        </span>
      ))}
    </span>
  )
}

/** Glass playlist card: cover, name, song count; the chalk button plays it from the top. */
export function PlaylistCard({ playlist, className = '' }: { playlist: Playlist; className?: string }) {
  const playTrack = usePlayerStore((s) => s.playTrack)
  const setQueue = useQueueStore((s) => s.setQueue)
  const tracks = (playlist.tracks ?? []).filter((t) => !t.deletedAt).map(snapshotToTrack)
  const count = playlist.trackIds.length

  const playAll = () => {
    if (!tracks[0]) return
    setQueue(tracks, 0)
    void playTrack(tracks[0])
  }

  return (
    <div className={`group relative p-2.5 rounded-[26px] glass hover:border-[var(--border-hover)] transition-colors ${className}`}>
      <button
        type="button"
        onClick={() => navigateTo('playlist', { playlistId: playlist.id })}
        className="block w-full text-left cursor-pointer select-none"
      >
        <span className="block aspect-square rounded-[20px] overflow-hidden bg-[var(--bg-elevated)]">
          <PlaylistCover playlist={playlist} />
        </span>
        <span className="mt-2.5 px-1 block text-sm font-semibold text-[var(--text-primary)] truncate">{playlist.name}</span>
        <span className="px-1 pb-1 block text-xs text-[var(--text-secondary)] truncate">
          {count} {count === 1 ? 'song' : 'songs'}
        </span>
      </button>
      {tracks.length > 0 && (
        // Sits over the cover's bottom-right corner: the box is the cover's square, the button takes the taps.
        <span className="pointer-events-none absolute inset-x-2.5 top-2.5 aspect-square flex items-end justify-end p-2">
          <button
            type="button"
            onClick={playAll}
            aria-label={`Play ${playlist.name}`}
            className="pointer-events-auto w-11 h-11 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[0_0_22px_-4px_var(--aura-1)] transition-transform hover:scale-105 active:scale-90 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </button>
        </span>
      )}
    </div>
  )
}

/** Dashed card at the end of the playlists that opens "Create playlist". */
export function NewPlaylistCard({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-2.5 rounded-[26px] border-2 border-dashed border-[var(--border-hover)] hover:border-[var(--aura-1)] bg-[var(--bg-glass)] text-left cursor-pointer transition-colors ${className}`}
    >
      <span className="aspect-square rounded-[20px] flex flex-col items-center justify-center gap-2 text-[var(--color-primary-soft)]">
        <Plus className="w-8 h-8" />
        <span className="text-sm font-semibold text-[var(--text-primary)]">New playlist</span>
      </span>
    </button>
  )
}
