import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { Clock, Play } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { cleanArtistName } from '../../utils/cleanArtist'
import { snapshotToTrack } from '../../stores/libraryTypes'
import type { Track } from '../../types'

function formatTimeAgo(timestamp: number): string {
  const diff = Math.floor((Date.now() - timestamp) / 1000)
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export function HistoryTab() {
  const history = useLibraryStore((s) => s.history)
  const playCounts = useLibraryStore((s) => s.playCounts)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)]">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Listening History</h2>
            <p className="text-xs text-[var(--text-secondary)]">{history.length} recently played tracks</p>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        {history.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] italic">
            No history yet. Start listening to tracks to track your plays!
          </div>
        ) : (
          history.map(({ track: snap, playedAt }, idx) => {
            const track: Track = snapshotToTrack(snap)
            const count = playCounts[track.id] || 0
            return (
              <div
                key={`${track.id}-${playedAt}`}
                onClick={() => void playTrack(track)}
                className="group flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer select-none text-xs"
              >
                <span className="w-5 text-center text-xs tabular-nums text-[var(--text-secondary)]">
                  {idx + 1}
                </span>

                <div className="w-9 h-9 rounded-lg overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-center">
                  <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="sm" />
                </div>

                <div className="flex-1 min-w-0 pr-2">
                  <p className="font-medium text-[var(--text-primary)] truncate">{track.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
                </div>

                {count > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/20 hidden sm:inline-block">
                    {count} {count === 1 ? 'play' : 'plays'}
                  </span>
                )}

                <span className="text-xs font-mono text-[var(--text-muted)] pr-2">
                  {formatTimeAgo(playedAt)}
                </span>

                <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      addToQueue(track)
                    }}
                    className="px-2 py-1 rounded text-[11px] text-[var(--text-secondary)] hover:text-white hover:bg-white/10"
                  >
                    + Queue
                  </button>
                  <button
                    type="button"
                    className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
                  >
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
