import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { snapshotToTrack, type HistoryItem } from '../../stores/libraryTypes'
import { trackBadge } from '../../utils/trackBadge'
import { groupHistoryByDay, timeAgo, type HistoryGroupId } from '../../utils/librarySummary'
import { ListPlus } from '../ui'
import { CompactTrackRow } from '../views/CompactTrackRow'
import { VirtualRows } from '../views/VirtualRows'

const GROUP_LABELS: Record<HistoryGroupId, { en: string; hi: string }> = {
  today: { en: 'Today', hi: 'आज' },
  yesterday: { en: 'Yesterday', hi: 'कल' },
  earlier: { en: 'Earlier', hi: 'पहले' },
}

type Entry = { kind: 'head'; id: HistoryGroupId } | { kind: 'row'; item: HistoryItem }
// Fixed heights, so the long list can be virtualised: a day heading, and a glass row (48 px cover, padding, border).
const HEAD = 52
const ROW = 66

function DayHeading({ id }: { id: HistoryGroupId }) {
  return (
    <h3 className="h-full flex items-end gap-3 pb-1.5 text-sm font-semibold">
      <span className="font-display text-[var(--text-primary)]">{GROUP_LABELS[id].en}</span>{' '}
      <span lang="hi" className="text-xs font-medium text-[var(--color-primary-soft)]">
        {GROUP_LABELS[id].hi}
      </span>
      <span aria-hidden="true" className="flex-1 h-px mb-2 bg-[var(--border-subtle)]" />
    </h3>
  )
}

/** Listening history grouped by day (Today / Yesterday / Earlier), virtualised. With a limit, only the newest plays. */
export function HistoryList({ limit }: { limit?: number }) {
  const history = useLibraryStore((s) => s.history)
  const playCounts = useLibraryStore((s) => s.playCounts)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  if (history.length === 0) {
    return (
      <div className="p-6 rounded-[24px] glass text-center space-y-1">
        <p className="text-sm font-medium text-[var(--text-primary)]">Nothing played yet</p>
        <p className="text-xs text-[var(--text-muted)]">Songs you play show up here, newest first.</p>
      </div>
    )
  }

  const entries: Entry[] = groupHistoryByDay(limit ? history.slice(0, limit) : history).flatMap((g) => [
    { kind: 'head' as const, id: g.id },
    ...g.items.map((item) => ({ kind: 'row' as const, item })),
  ])

  const row = ({ track: snap, playedAt }: HistoryItem) => {
    const track = snapshotToTrack(snap)
    const plays = playCounts[track.id] || 0
    return (
      <CompactTrackRow
        track={track}
        badge={trackBadge(track, vault)}
        isActive={track.id === currentId}
        onPlay={() => void playTrack(track)}
        meta={plays > 1 ? `${timeAgo(playedAt)}, ${plays} plays` : timeAgo(playedAt)}
        trailing={
          <button
            type="button"
            onClick={() => addToQueue(track)}
            aria-label={`Add ${track.title} to queue`}
            title="Add to queue"
            className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)] transition-colors cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
          </button>
        }
      />
    )
  }

  return (
    <VirtualRows
      items={entries}
      keyOf={(e) => (e.kind === 'head' ? `day-${e.id}` : `${e.item.track.id}-${e.item.playedAt}`)}
      sizeOf={(e) => (e.kind === 'head' ? HEAD : ROW)}
      renderRow={(e) => (e.kind === 'head' ? <DayHeading id={e.id} /> : row(e.item))}
    />
  )
}
