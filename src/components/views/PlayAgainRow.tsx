import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { Play, HoverLift } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { cleanArtistName } from '../../utils/cleanArtist'

export function PlayAgainRow() {
  const history = useLibraryStore((s) => s.history)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const recentTracks = history.slice(0, 4).map((h) => snapshotToTrack(h.track))

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Play again</h2>
        <span className="text-xs text-[var(--text-secondary)]">History</span>
      </div>

      {recentTracks.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center space-y-1">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            No history yet
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Tracks you play will appear here for quick replay
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {recentTracks.map((track) => (
            <HoverLift key={track.id}>
              <div
                onClick={() => void playTrack(track)}
                className="group p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/40 cursor-pointer transition-colors space-y-2 select-none"
              >
                <div className="w-full aspect-square rounded-xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center relative">
                  <TrackArtwork
                    key={track.id}
                    track={track}
                    alt={track.title}
                    iconSize="md"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <div className="w-9 h-9 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{track.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
                </div>
              </div>
            </HoverLift>
          ))}
        </div>
      )}
    </section>
  )
}
