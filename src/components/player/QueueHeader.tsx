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
  return (
    <div className="space-y-3 pb-2 border-b border-[var(--border-subtle)] flex-shrink-0">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Queue</h3>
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
