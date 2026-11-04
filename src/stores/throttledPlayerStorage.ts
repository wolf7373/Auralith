import { createJSONStorage, type StateStorage } from 'zustand/middleware'
import type { PlayerState } from './playerStore'

let pendingKey: string | null = null
let pendingValue: string | null = null
let throttleTimer: ReturnType<typeof setTimeout> | null = null
let lastTimeWrite = 0
let lastTrackId: string | null = null
let lastVolume = 1
let lastMuted = false

export function flushPlayerStorage(): void {
  if (throttleTimer) {
    clearTimeout(throttleTimer)
    throttleTimer = null
  }
  if (pendingKey && pendingValue !== null && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(pendingKey, pendingValue)
    } catch {
      // ignore
    }
    pendingKey = null
    pendingValue = null
    lastTimeWrite = Date.now()
  }
}

export function resetThrottledStorageForTesting(): void {
  if (throttleTimer) {
    clearTimeout(throttleTimer)
    throttleTimer = null
  }
  pendingKey = null
  pendingValue = null
  lastTimeWrite = 0
  lastTrackId = null
  lastVolume = 1
  lastMuted = false
}

// Setup pagehide and visibilitychange listeners
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flushPlayerStorage())
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushPlayerStorage()
      }
    })
  }
}

export const throttledRawStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage.getItem(name)
  },
  setItem: (name: string, value: string): void => {
    pendingKey = name
    pendingValue = value

    let forceImmediate = false
    try {
      const parsed = JSON.parse(value) as { state?: Partial<PlayerState> }
      const st = parsed?.state
      const currentTrackId = st?.currentTrack ? st.currentTrack.id : null
      const volume = st?.volume ?? 1
      const isMuted = st?.isMuted ?? false

      if (currentTrackId !== lastTrackId || volume !== lastVolume || isMuted !== lastMuted) {
        forceImmediate = true
        lastTrackId = currentTrackId
        lastVolume = volume
        lastMuted = isMuted
      }
    } catch {
      forceImmediate = true
    }

    const now = Date.now()
    if (forceImmediate || now - lastTimeWrite >= 5000) {
      flushPlayerStorage()
    } else if (!throttleTimer) {
      const delay = Math.max(100, 5000 - (now - lastTimeWrite))
      throttleTimer = setTimeout(() => {
        throttleTimer = null
        flushPlayerStorage()
      }, delay)
    }
  },
  removeItem: (name: string): void => {
    if (throttleTimer) {
      clearTimeout(throttleTimer)
      throttleTimer = null
    }
    pendingKey = null
    pendingValue = null
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(name)
    }
  },
}

export const throttledPlayerStorage = createJSONStorage(() => throttledRawStorage)
