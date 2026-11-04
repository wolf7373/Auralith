import { Search } from '../ui'

interface LyricsControlsProps {
  offset: number
  isAlignMode: boolean
  onToggleAlign: () => void
  onAdjust: (delta: number) => void
  onReset: () => void
  onOpenFindModal?: () => void
}

export function LyricsControls({
  offset,
  isAlignMode,
  onToggleAlign,
  onAdjust,
  onReset,
  onOpenFindModal,
}: LyricsControlsProps) {
  const formatted = `${offset >= 0 ? '+' : ''}${offset.toFixed(2)}s`

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] select-none">
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-[var(--text-muted)]">SYNC</span>
        <span className="font-mono font-medium text-[var(--text-primary)]" data-testid="lyrics-offset-display">
          {formatted}
        </span>
        {onOpenFindModal && (
          <button
            type="button"
            onClick={onOpenFindModal}
            className="ml-1 p-1 rounded hover:bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Search lyrics manually on LRCLIB"
          >
            <Search className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onAdjust(-2)}
          className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-base)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95 transition-transform"
          title="Delay lyrics (-2s)"
        >
          -2s
        </button>
        <button
          type="button"
          onClick={() => onAdjust(-0.5)}
          className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-base)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95 transition-transform"
          title="Delay lyrics (-0.5s)"
        >
          -0.5s
        </button>
        <button
          type="button"
          onClick={() => onAdjust(0.5)}
          className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-base)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95 transition-transform"
          title="Advance lyrics (+0.5s)"
        >
          +0.5s
        </button>
        <button
          type="button"
          onClick={() => onAdjust(2)}
          className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--bg-base)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95 transition-transform"
          title="Advance lyrics (+2s)"
        >
          +2s
        </button>
        <button
          type="button"
          onClick={onReset}
          className="px-1.5 py-0.5 rounded text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-pointer"
          title="Reset sync"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onToggleAlign}
          className={`ml-1 px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
            isAlignMode
              ? 'bg-[var(--color-primary)] text-[var(--text-inverse)] shadow-sm'
              : 'bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--color-primary)] hover:border-[var(--color-primary)]'
          }`}
          title="Tap Align, then tap the active lyric line you hear right now to sync"
        >
          {isAlignMode ? 'Tap line...' : 'Align'}
        </button>
      </div>
    </div>
  )
}
