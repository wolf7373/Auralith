import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Heart, Shuffle } from '../ui'
import { SectionHeader } from './SectionHeader'
import { HomeTrackCard } from './HomeTrackCard'
import { HomeShelfSeeAll } from './HomeShelfSeeAll'
import { SHELF_ROW } from './homeShelf'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { navigateTo } from '../../utils/hashRouter'

const HOME_LIMIT = 12

/** Liked songs as a shelf of covers; playing one queues the whole liked list from there. */
export function HomeLikedSongs() {
  const allLiked = useLibraryStore((s) => s.likedTracks)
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
      <div className={SHELF_ROW}>
        {tracks.slice(0, HOME_LIMIT).map((track, i) => (
          <HomeTrackCard key={track.id} track={track} onPlay={() => playAt(i)} />
        ))}
        {tracks.length > HOME_LIMIT && (
          <HomeShelfSeeAll label={`All ${tracks.length}`} onClick={() => navigateTo('library', { libraryTab: 'liked' })} />
        )}
      </div>
    </section>
  )
}
