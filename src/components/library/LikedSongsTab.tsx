import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Shuffle, Heart } from '../ui'
import { Track } from '../views/Track'
import { VirtualRows } from '../views/VirtualRows'
import { snapshotToTrack } from '../../stores/libraryTypes'
import type { Track as TrackType } from '../../types'

function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0 min'
  const mins = Math.floor(seconds / 60)
  return `${mins} min`
}

/** All liked songs: a glass header with Play all and Shuffle, then the virtualised list. */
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
      <div className="p-4 md:p-5 rounded-[26px] glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="w-14 h-14 shrink-0 rounded-[18px] flex items-center justify-center bg-[linear-gradient(140deg,var(--like),var(--aura-1))] text-[var(--text-primary)] shadow-[0_14px_30px_-14px_var(--aura-1)]">
            <Heart className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-[1.2rem] md:text-[1.35rem] tracking-[-0.01em] text-[var(--text-primary)]">
              Liked songs{' '}
              <span lang="hi" className="font-sans text-sm font-medium text-[var(--color-primary-soft)]">
                पसंद किए गाने
              </span>
            </h2>
            <p className="text-sm text-[var(--text-secondary)] tabular-nums">
              {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}, {formatDuration(totalDuration)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayAll}
            disabled={tracks.length === 0}
            className="min-h-[44px] px-5 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_26px_-6px_var(--aura-1)] text-sm font-semibold flex items-center gap-2 hover:scale-[1.03] active:scale-95 transition disabled:opacity-40 disabled:shadow-none cursor-pointer"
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
            className="w-11 h-11 rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="p-6 rounded-[24px] glass text-center space-y-1">
          <p className="text-sm font-medium text-[var(--text-primary)]">No liked songs yet</p>
          <p className="text-xs text-[var(--text-muted)]">Tap the heart on any song to keep it here.</p>
        </div>
      ) : (
        <VirtualRows
          items={tracks}
          keyOf={(t, idx) => `${t.id}-${idx}`}
          renderRow={(t, idx) => (
            <Track track={t} index={idx} isActive={t.id === currentId} onPlay={() => void playTrack(t)} onAddToQueue={() => addToQueue(t)} />
          )}
        />
      )}
    </section>
  )
}
