import { useSettingsStore } from '../../stores/settingsStore'
import { X } from './index'

export function SwipeHintBanner() {
  const hasDismissed = useSettingsStore((s) => s.hasDismissedSwipeHint)
  const setDismissed = useSettingsStore((s) => s.setDismissedSwipeHint)

  if (hasDismissed) return null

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
        className="p-0.5 rounded-full hover:text-[var(--text-primary)] cursor-pointer"
        aria-label="Dismiss swipe hint"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}
