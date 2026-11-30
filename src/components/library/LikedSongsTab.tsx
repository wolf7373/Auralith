import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Shuffle, Heart, PressScale } from '../ui'
import { Track } from '../views/Track'
import { snapshotToTrack } from '../../stores/libraryTypes'
import type { Track as TrackType } from '../../types'

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0 min'
  const mins = Math.floor(seconds / 60)
  return `${mins} min`
}

export function LikedSongsTab() {
  const allLiked = useLibraryStore((s) => s.likedTracks)
  const likedTracks = allLiked.filter((t) => !t.deletedAt)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const setQueue = useQueueStore((s) => s.setQueue)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  const tracks: TrackType[] = likedTracks.map(snapshotToTrack)
  const totalDuration = tracks.reduce((acc, t) => acc + (t.duration || 0), 0)

  const handlePlayAll = () => {
    if (tracks.length === 0) return
    setQueue(tracks, 0)
    if (tracks[0]) void playTrack(tracks[0])
  }

  const handleShuffle = () => {
    if (tracks.length === 0) return
    setQueue(tracks, 0)
    useQueueStore.getState().setShuffle(true)
    const currentQueue = useQueueStore.getState().queue
    if (currentQueue[0]) void playTrack(currentQueue[0])
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--color-primary)]">
            <Heart className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Liked Songs</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {tracks.length} songs • {formatDuration(totalDuration)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <PressScale>
            <button
              type="button"
              onClick={handlePlayAll}
              disabled={tracks.length === 0}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-2 shadow-sm disabled:opacity-40 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play all</span>
            </button>
          </PressScale>
          <button
            type="button"
            onClick={handleShuffle}
            disabled={tracks.length === 0}
            className="p-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            title="Shuffle liked songs"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1">
        {tracks.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center space-y-1">
            <p className="text-xs font-semibold text-[var(--text-primary)]">No liked songs yet</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Click the heart icon on any song to save it here for instant access.
            </p>
          </div>
        ) : (
          tracks.map((t, idx) => (
            <Track
              key={`${t.id}-${idx}`}
              track={t}
              index={idx}
              onPlay={() => void playTrack(t)}
              onAddToQueue={() => addToQueue(t)}
            />
          ))
        )}
      </div>
    </div>
  )
}
