import { useQueueStore } from '../../stores/queueStore'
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
  upNextCount,
  historyCount,
  activeTab,
  onSelectTab,
  onClearQueue,
}: QueueHeaderProps) {
  const shuffle = useQueueStore((s) => s.shuffle)
  const repeatMode = useQueueStore((s) => s.repeatMode)

  return (
    <div className="space-y-3 pb-1 flex-shrink-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Queue</h3>
          {(shuffle || repeatMode !== 'off') && (
            <div className="flex items-center gap-1.5">
              {shuffle && (
                <span
                  data-testid="chip-shuffle"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40"
                >
                  Shuffle on
                </span>
              )}
              {repeatMode === 'all' && (
                <span
                  data-testid="chip-repeat-all"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40"
                >
                  Repeat all
                </span>
              )}
              {repeatMode === 'one' && (
                <span
                  data-testid="chip-repeat-one"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--text-primary)] border border-[var(--aura-1)]/40"
                >
                  Repeat one
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <ShuffleButton className="w-7 h-7 min-h-[32px] min-w-[32px]" iconClassName="w-3.5 h-3.5" />
          <RepeatButton className="w-7 h-7 min-h-[32px] min-w-[32px]" iconClassName="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={onClearQueue}
            disabled={queueLength === 0}
            className="text-xs font-semibold h-8 px-3 rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ml-1"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-full glass text-xs font-medium">
        <button
          type="button"
          onClick={() => onSelectTab('upnext')}
          className={`flex-1 h-8 rounded-full transition-colors cursor-pointer text-center ${
            activeTab === 'upnext'
              ? 'bg-[var(--bg-glass-strong)] text-[var(--text-primary)] font-semibold shadow-[inset_0_0_0_1px_var(--aura-1)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Up next ({upNextCount})
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('history')}
          className={`flex-1 h-8 rounded-full transition-colors cursor-pointer text-center ${
            activeTab === 'history'
              ? 'bg-[var(--bg-glass-strong)] text-[var(--text-primary)] font-semibold shadow-[inset_0_0_0_1px_var(--aura-1)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          History ({historyCount})
        </button>
      </div>
    </div>
  )
}
