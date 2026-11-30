import { useSyncExternalStore } from 'react'
import { applyUpdate, isUpdateReady, subscribeUpdateReady } from '../../pwa/serviceWorkerUpdate'

/** Shown while a new service worker (new deploy) waits; Reload lets it take over and loads the new version. */
export function UpdateAvailableToast() {
  const ready = useSyncExternalStore(subscribeUpdateReady, isUpdateReady, () => false)
  if (!ready) return null
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="update-available-toast"
      className="fixed bottom-[104px] md:bottom-[96px] left-1/2 -translate-x-1/2 z-[var(--z-toast,60)] flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-md select-none max-w-[90vw]"
    >
      <span>Naya version aaya</span>
      <span aria-hidden="true" className="text-[var(--text-secondary)]">·</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="px-2.5 py-1 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] font-semibold hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        Reload
      </button>
    </div>
  )
}
