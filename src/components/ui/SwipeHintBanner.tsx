import { useSettingsStore } from '../../stores/settingsStore'
import { X } from './index'

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window
}

export function SwipeHintBanner() {
  const hasDismissed = useSettingsStore((s) => s.hasDismissedSwipeHint)
  const setDismissed = useSettingsStore((s) => s.setDismissedSwipeHint)

  if (hasDismissed || !isTouchDevice()) return null

  return (
    <div
      role="status"
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] shadow-sm animate-fade-in"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-pulse" />
      <span>Swipe karke gaana badlo</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="p-0.5 rounded-full hover:text-[var(--text-primary)] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
        aria-label="Dismiss swipe hint"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}
