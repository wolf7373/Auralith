import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { ChevronRight } from '../ui'
import { HomeTrackCard } from './HomeTrackCard'
import { SectionHeader } from './SectionHeader'
import { SHELF_ROW } from './homeShelf'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { navigateTo } from '../../utils/hashRouter'

export function PlayAgainRow() {
  const history = useLibraryStore((s) => s.history)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const seen = new Set<string>()
  const recentTracks = history
    .filter((h) => (seen.has(h.track.id) ? false : (seen.add(h.track.id), true)))
    .slice(0, 10)
    .map((h) => snapshotToTrack(h.track))

  if (recentTracks.length === 0) return null

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Play again"
        subtitle="From your recent listening"
        action={{
          label: 'See all',
          onClick: () => navigateTo('library', { libraryTab: 'history' }),
          icon: <ChevronRight className="w-4 h-4" />,
        }}
      />

      <div className={SHELF_ROW}>
        {recentTracks.map((track) => (
          <HomeTrackCard key={track.id} track={track} onPlay={() => void playTrack(track)} />
        ))}
      </div>
    </section>
  )
}
