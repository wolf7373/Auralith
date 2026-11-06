import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './adapters'
import { usePlayerStore } from './stores/playerStore'
import { useQueueStore } from './stores/queueStore'
import { useUIStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'

if (import.meta.env.DEV) {
  ;(window as unknown as { __AGAIN_GAIN__: unknown }).__AGAIN_GAIN__ = {
    playerStore: usePlayerStore,
    queueStore: useQueueStore,
    uiStore: useUIStore,
    settingsStore: useSettingsStore,
  }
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
