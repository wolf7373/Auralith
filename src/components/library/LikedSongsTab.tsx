import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Shuffle, Heart } from '../ui'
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
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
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
    <section aria-label="Liked songs" className="space-y-4">
      <div className="p-4 md:p-5 rounded-3xl bg-[var(--accent-secondary)]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[var(--like)] to-[var(--accent-secondary)] text-[var(--on-accent)] shadow-[var(--shadow-card)]">
            <Heart className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <h2 className="text-title text-[var(--text-primary)]">
              Liked songs{' '}
              <span lang="hi" className="text-sm font-medium text-[var(--color-primary-soft)]/80">
                पसंद किए गाने
              </span>
            </h2>
            <p className="text-sm text-[var(--accent-secondary)] tabular-nums">
              {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} · {formatDuration(totalDuration)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayAll}
            disabled={tracks.length === 0}
            className="min-h-[44px] px-5 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] text-sm font-semibold flex items-center gap-2 shadow-[var(--shadow-amber)] hover:brightness-110 active:scale-95 transition disabled:opacity-40 disabled:shadow-none cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Play all
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            disabled={tracks.length === 0}
            aria-label="Shuffle liked songs"
            title="Shuffle liked songs"
            className="w-11 h-11 rounded-full bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {tracks.length === 0 ? (
          <div className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">No liked songs yet</p>
            <p className="text-xs text-[var(--text-muted)]">Tap the heart on any song to keep it here.</p>
          </div>
        ) : (
          tracks.map((t, idx) => (
            <Track
              key={`${t.id}-${idx}`}
              track={t}
              index={idx}
              isActive={t.id === currentId}
              onPlay={() => void playTrack(t)}
              onAddToQueue={() => addToQueue(t)}
            />
          ))
        )}
      </div>
    </section>
  )
}
