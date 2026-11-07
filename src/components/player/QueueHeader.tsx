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
    <div className="space-y-2.5 pb-2 border-b border-[var(--border-subtle)] flex-shrink-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Queue</h3>
          {(shuffle || repeatMode !== 'off') && (
            <div className="flex items-center gap-1.5">
              {shuffle && (
                <span
                  data-testid="chip-shuffle"
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/20"
                >
                  Shuffle on
                </span>
              )}
              {repeatMode === 'all' && (
                <span
                  data-testid="chip-repeat-all"
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/20"
                >
                  Repeat all
                </span>
              )}
              {repeatMode === 'one' && (
                <span
                  data-testid="chip-repeat-one"
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/20"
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
            className="text-xs px-2.5 py-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors ml-1"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium">
        <button
          type="button"
          onClick={() => onSelectTab('upnext')}
          className={`flex-1 py-1.5 rounded-md transition-colors cursor-pointer text-center ${
            activeTab === 'upnext'
              ? 'bg-[var(--accent-glow)] text-[var(--text-primary)] font-semibold'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Up next ({upNextCount})
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('history')}
          className={`flex-1 py-1.5 rounded-md transition-colors cursor-pointer text-center ${
            activeTab === 'history'
              ? 'bg-[var(--accent-glow)] text-[var(--text-primary)] font-semibold'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          History ({historyCount})
        </button>
      </div>
    </div>
  )
}
