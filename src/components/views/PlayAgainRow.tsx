import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { Play, ChevronRight } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { SectionHeader } from './SectionHeader'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { cleanArtistName } from '../../utils/cleanArtist'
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
            <button
              key={track.id}
              type="button"
              onClick={() => void playTrack(track)}
              aria-label={`Play ${track.title}`}
              className="group snap-start shrink-0 w-36 md:w-44 text-left cursor-pointer select-none"
            >
              <span className="relative block aspect-square rounded-2xl overflow-hidden bg-[var(--bg-elevated)] shadow-[var(--shadow-card)]">
                <TrackArtwork key={track.id} track={track} alt="" iconSize="md" />
                <span className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-[var(--shadow-amber)] transition-transform group-hover:scale-110 group-active:scale-90">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </span>
              <span className="mt-2 block text-sm font-semibold text-[var(--text-primary)] truncate">{track.title}</span>
              <span className="block text-xs text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
