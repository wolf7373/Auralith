import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { snapshotToTrack } from '../../stores/libraryTypes'
import { trackBadge } from '../../utils/trackBadge'
import { groupHistoryByDay, timeAgo, type HistoryGroupId } from '../../utils/librarySummary'
import { ListPlus } from '../ui'
import { CompactTrackRow } from '../views/CompactTrackRow'

const GROUP_LABELS: Record<HistoryGroupId, { en: string; hi: string }> = {
  today: { en: 'Today', hi: 'आज' },
  yesterday: { en: 'Yesterday', hi: 'कल' },
  earlier: { en: 'Earlier', hi: 'पहले' },
}

/** Listening history grouped by day (Today / Yesterday / Earlier). With a limit, only the newest plays. */
export function HistoryList({ limit }: { limit?: number }) {
  const history = useLibraryStore((s) => s.history)
  const playCounts = useLibraryStore((s) => s.playCounts)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  if (history.length === 0) {
    return (
      <div className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-1">
        <p className="text-sm font-medium text-[var(--text-primary)]">Nothing played yet</p>
        <p className="text-xs text-[var(--text-muted)]">Songs you play show up here, newest first.</p>
      </div>
    )
  }

  const groups = groupHistoryByDay(limit ? history.slice(0, limit) : history)
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.id} className="space-y-2">
          <h3 className="flex items-center gap-3 text-sm font-semibold text-[var(--color-primary)]">
            <span>
              {GROUP_LABELS[group.id].en}{' '}
              <span lang="hi" className="font-medium text-[var(--color-primary-soft)]/80">
                {GROUP_LABELS[group.id].hi}
              </span>
            </span>
            <span aria-hidden="true" className="flex-1 h-px bg-[var(--bg-highest)]" />
          </h3>
          <ul className="space-y-2">
            {group.items.map(({ track: snap, playedAt }) => {
              const track = snapshotToTrack(snap)
              const plays = playCounts[track.id] || 0
              return (
                <li key={`${track.id}-${playedAt}`}>
                  <CompactTrackRow
                    track={track}
                    badge={trackBadge(track, vault)}
                    isActive={track.id === currentId}
                    onPlay={() => void playTrack(track)}
                    meta={plays > 1 ? `${timeAgo(playedAt)} · ${plays} plays` : timeAgo(playedAt)}
                    trailing={
                      <button
                        type="button"
                        onClick={() => addToQueue(track)}
                        aria-label={`Add ${track.title} to queue`}
                        title="Add to queue"
                        className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-highest)] transition-colors cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                    }
                  />
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
