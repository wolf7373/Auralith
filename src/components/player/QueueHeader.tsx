import { useQueueStore } from '../../stores/queueStore'
import { Clock } from '../ui'
import { ShuffleButton } from './ShuffleButton'
import { RepeatButton } from './RepeatButton'

interface QueueHeaderProps {
  queueLength: number
  upNextCount: number
  historyCount: number
  activeTab: 'upnext' | 'history'
  onSelectTab: (tab: 'upnext' | 'history') => void
  onClearQueue: () => void
}

export function QueueHeader({
  queueLength,
  historyCount,
  activeTab,
  onSelectTab,
  onClearQueue,
}: QueueHeaderProps) {
  const shuffle = useQueueStore((s) => s.shuffle)
  const repeatMode = useQueueStore((s) => s.repeatMode)
  const isHistory = activeTab === 'history'

  return (
    <div className="flex items-center justify-between gap-2 pb-1 flex-shrink-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <h3 className="font-display text-sm font-bold tracking-[-0.01em] text-[var(--text-primary)] truncate">
          {isHistory ? 'History' : 'Queue'}
        </h3>
        {shuffle && (
          <span data-testid="chip-shuffle" className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40">
            Shuffle on
          </span>
        )}
        {repeatMode === 'all' && (
          <span data-testid="chip-repeat-all" className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40">
            Repeat all
          </span>
        )}
        {repeatMode === 'one' && (
          <span data-testid="chip-repeat-one" className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40">
            Repeat one
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab(isHistory ? 'upnext' : 'history')}
          aria-pressed={isHistory}
          aria-label={isHistory ? 'Show up next' : `Show history (${historyCount})`}
          title={isHistory ? 'Back to Up next' : 'History'}
          className={`h-7 px-2 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            isHistory
              ? 'bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/50'
              : 'glass text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Clock className="w-3 h-3" />
          <span className="tabular-nums">{historyCount}</span>
        </button>
        <ShuffleButton className="w-7 h-7 min-h-[32px] min-w-[32px]" iconClassName="w-3.5 h-3.5" />
        <RepeatButton className="w-7 h-7 min-h-[32px] min-w-[32px]" iconClassName="w-3.5 h-3.5" />
        <button
          type="button"
          onClick={onClearQueue}
          disabled={queueLength === 0}
          className="text-[11px] font-semibold h-7 px-2.5 rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Clear
        </button>
      </div>
    </div>
  )
}
