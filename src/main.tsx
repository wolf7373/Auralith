import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './adapters'
import { usePlayerStore } from './stores/playerStore'
import { useQueueStore } from './stores/queueStore'
import { useUIStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'
import { useLibraryStore } from './stores/libraryStore'
import { useLyricsStore } from './stores/lyricsStore'
import { registerServiceWorker } from './pwa/serviceWorkerUpdate'

if (typeof window !== 'undefined') {
  const exposed = {
    playerStore: usePlayerStore,
    queueStore: useQueueStore,
    uiStore: useUIStore,
    settingsStore: useSettingsStore,
    libraryStore: useLibraryStore,
    lyricsStore: useLyricsStore,
  }
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__AGAIN_GAIN__ = exposed
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__RESONIX__ = exposed
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__AURALITH__ = exposed
}

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Failed to find root element')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// Production build only (no-op in dev): app shell offline + "Naya version aaya" updates.
registerServiceWorker()

const scheduleIdle =
  typeof window !== 'undefined' && 'requestIdleCallback' in window
    ? (fn: () => void) =>
        (
          window as unknown as {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void
          }
        ).requestIdleCallback(fn, { timeout: 2000 })
    : (fn: () => void) => setTimeout(fn, 500)

scheduleIdle(() => {
  // Non-critical startup tasks: background vault metadata sync, search history warm-up
  try {
    import('./services/vault/vaultDb')
      .then(({ listVaultMetadata }) => {
        listVaultMetadata()
          .then((items) => {
            useLibraryStore.getState().setLocalVaultMeta(items)
          })
          .catch(() => {})
      })
      .catch(() => {})
  } catch (err) {
    void err
  }
})
