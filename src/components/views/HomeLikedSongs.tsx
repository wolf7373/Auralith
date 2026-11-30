import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Heart, Shuffle } from '../ui'
import { LikeButton } from '../player/LikeButton'
import { SectionHeader } from './SectionHeader'
import { CompactTrackRow } from './CompactTrackRow'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { trackBadge } from '../../utils/trackBadge'
import { navigateTo } from '../../utils/hashRouter'

const HOME_LIMIT = 5

export function HomeLikedSongs() {
  const allLiked = useLibraryStore((s) => s.likedTracks)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const tracks = allLiked.filter((t) => !t.deletedAt).map(snapshotToTrack)
  if (tracks.length === 0) return null

  const playAt = (index: number) => {
    useQueueStore.getState().setQueue(tracks, index)
    const t = tracks[index]
    if (t) void playTrack(t)
  }

  const shuffle = () => {
    const queue = useQueueStore.getState()
    queue.setQueue(tracks, 0)
    queue.setShuffle(true)
    const first = useQueueStore.getState().queue[0]
    if (first) void playTrack(first)
  }

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Liked songs"
        hindi="पसंदीदा"
        icon={<Heart className="w-5 h-5 fill-current text-[var(--like)]" />}
        chip={`${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`}
        action={{ label: 'Shuffle', onClick: shuffle, icon: <Shuffle className="w-4 h-4" /> }}
      />
      <div className="space-y-2">
        {tracks.slice(0, HOME_LIMIT).map((track, i) => (
          <CompactTrackRow
            key={track.id}
            track={track}
            badge={trackBadge(track, vault)}
            isActive={track.id === currentId}
            onPlay={() => playAt(i)}
            trailing={<LikeButton track={track} size="sm" />}
          />
        ))}
      </div>
      {tracks.length > HOME_LIMIT && (
        <button
          type="button"
          onClick={() => navigateTo('library', { libraryTab: 'liked' })}
          className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--bg-low)] cursor-pointer transition-colors"
        >
          See all {tracks.length} liked songs
        </button>
      )}
    </section>
  )
}
