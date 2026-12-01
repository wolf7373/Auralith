import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { ChevronRight } from '../ui'
import { HomeTrackCard } from './HomeTrackCard'
import { SectionHeader } from './SectionHeader'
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

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Play again"
        hindi="फिर से सुनें"
        subtitle={recentTracks.length > 0 ? 'From your recent listening' : undefined}
        action={{
          label: 'See all',
          onClick: () => navigateTo('library', { libraryTab: 'history' }),
          icon: <ChevronRight className="w-4 h-4" />,
        }}
      />

      {recentTracks.length === 0 ? (
        <div className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-1">
          <p className="text-sm font-medium text-[var(--text-primary)]">No history yet</p>
          <p className="text-xs text-[var(--text-muted)]">Songs you play show up here for a quick replay.</p>
        </div>
      ) : (
        <div className="-mx-6 px-6 scroll-px-6 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar">
          {recentTracks.map((track) => (
            <HomeTrackCard key={track.id} track={track} onPlay={() => void playTrack(track)} />
          ))}
        </div>
      )}
    </section>
  )
}
