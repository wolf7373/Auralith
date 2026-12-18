import { useState } from 'react'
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
  const [isOpen, setIsOpen] = useState(false)
  const formatted = `${offset >= 0 ? '+' : ''}${offset.toFixed(2)}s`

  return (
    <div className="relative flex-shrink-0 mx-3 mb-1 rounded-2xl glass text-[11px] text-[var(--text-secondary)] select-none">
      <div className="flex items-center justify-between px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-muted)]">SYNC</span>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="font-mono font-medium text-[var(--text-primary)] hover:text-[var(--aura-1)] px-2 py-0.5 rounded-full bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            data-testid="lyrics-offset-display"
            title="Click to toggle sync adjustment controls"
          >
            {formatted}
          </button>
          {onOpenFindModal && (
            <button
              type="button"
              onClick={onOpenFindModal}
              className="p-1 rounded-full hover:bg-[var(--bg-glass-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
              title="Search lyrics manually on LRCLIB"
            >
              <Search className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer px-1.5 py-0.5"
        >
          {isOpen ? 'Hide controls' : 'Adjust sync'}
        </button>
      </div>

      {(isOpen || isAlignMode) && (
        <div className="px-3 py-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onAdjust(-2)}
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95"
            title="Delay lyrics (-2s)"
          >
            -2s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(-0.5)}
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95"
            title="Delay lyrics (-0.5s)"
          >
            -0.5s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(0.5)}
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95"
            title="Advance lyrics (+0.5s)"
          >
            +0.5s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(2)}
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] cursor-pointer active:scale-95"
            title="Advance lyrics (+2s)"
          >
            +2s
          </button>
          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-1 rounded-full text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-pointer"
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
                : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--color-primary)] hover:border-[var(--color-primary)]'
            }`}
            title="Tap Align, then tap the active lyric line you hear right now to sync"
          >
            {isAlignMode ? 'Tap line...' : 'Align'}
          </button>
        </div>
      )}
    </div>
  )
}
