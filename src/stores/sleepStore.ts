import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { usePlayerStore } from './playerStore'
import { toast } from '../components/ui/toastService'

export type SleepTimerOption = 'off' | '15' | '30' | '45' | '60' | 'end_of_track'

export interface SleepState {
  option: SleepTimerOption
  targetTimestamp: number | null
  remainingSeconds: number
  isFadingOut: boolean

  setTimer: (option: SleepTimerOption) => void
  cancelTimer: () => void
  checkExpiration: () => void
  onTrackEnded: () => boolean
}

let tickerInterval: ReturnType<typeof setInterval> | null = null
let fadeAbortController: AbortController | null = null

function stopTicker() {
  if (tickerInterval !== null) {
    clearInterval(tickerInterval)
    tickerInterval = null
  }
  if (fadeAbortController) {
    fadeAbortController.abort()
    fadeAbortController = null
  }
}

async function executeFadeAndPause(set: (fn: (state: SleepState) => Partial<SleepState>) => void) {
  set(() => ({ isFadingOut: true }))
  const player = usePlayerStore.getState()
  const initialVolume = player.volume

  fadeAbortController = new AbortController()
  const signal = fadeAbortController.signal

  // Fade out over ~1.5 seconds (10 steps of 150ms)
  const steps = 10
  const stepDuration = 150
  for (let i = 1; i <= steps; i++) {
    await new Promise((resolve) => setTimeout(resolve, stepDuration))
    if (signal.aborted) return
    const factor = Math.max(0, 1 - i / steps)
    player.setVolume(initialVolume * factor)
  }

  if (signal.aborted) return
  // Pause playback cleanly
  player.pause()

  // Restore initial volume for next playback session
  player.setVolume(initialVolume)

  // Notify user via toast
  if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'test') {
    toast.info('Sleep timer: playback roka gaya')
  }

  // Reset timer state
  stopTicker()
  set(() => ({
    option: 'off',
    targetTimestamp: null,
    remainingSeconds: 0,
    isFadingOut: false,
  }))
}

export const useSleepStore = create<SleepState>()(
  persist(
    (set, get) => ({
      option: 'off',
      targetTimestamp: null,
      remainingSeconds: 0,
      isFadingOut: false,

      setTimer: (option: SleepTimerOption) => {
        stopTicker()
        if (option === 'off') {
          set({ option: 'off', targetTimestamp: null, remainingSeconds: 0, isFadingOut: false })
          return
        }

        if (option === 'end_of_track') {
          set({ option: 'end_of_track', targetTimestamp: null, remainingSeconds: 0, isFadingOut: false })
          return
        }

        const minutes = parseInt(option, 10)
        const ms = minutes * 60 * 1000
        const target = Date.now() + ms
        set({
          option,
          targetTimestamp: target,
          remainingSeconds: minutes * 60,
          isFadingOut: false,
        })

        // Start 1-second interval loop
        tickerInterval = setInterval(() => {
          get().checkExpiration()
        }, 1000)
      },

      cancelTimer: () => {
        stopTicker()
        set({ option: 'off', targetTimestamp: null, remainingSeconds: 0, isFadingOut: false })
      },

      checkExpiration: () => {
        const state = get()
        if (state.option === 'off' || state.option === 'end_of_track' || !state.targetTimestamp) {
          stopTicker()
          return
        }

        const now = Date.now()
        const diffMs = state.targetTimestamp - now
        if (diffMs <= 0) {
          if (!state.isFadingOut) {
            void executeFadeAndPause(set)
          }
          return
        }

        const remaining = Math.max(0, Math.ceil(diffMs / 1000))
        set({ remainingSeconds: remaining })
      },

      onTrackEnded: () => {
        const state = get()
        if (state.option === 'end_of_track') {
          stopTicker()
          usePlayerStore.getState().pause()
          if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'test') {
            toast.info('Sleep timer: playback roka gaya')
          }
          set({ option: 'off', targetTimestamp: null, remainingSeconds: 0, isFadingOut: false })
          return true
        }
        return false
      },
    }),
    {
      name: 'again-gain-sleep',
      partialize: (state) => ({
        option: state.option,
        targetTimestamp: state.targetTimestamp,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        if (state.option === 'off' || state.option === 'end_of_track' || !state.targetTimestamp) {
          state.remainingSeconds = 0
          return
        }

        const now = Date.now()
        if (state.targetTimestamp <= now) {
          // Expired while offline/refreshed: reset cleanly with NO autoplay
          state.option = 'off'
          state.targetTimestamp = null
          state.remainingSeconds = 0
          state.isFadingOut = false
        } else {
          // Still valid remaining duration
          state.remainingSeconds = Math.ceil((state.targetTimestamp - now) / 1000)
          stopTicker()
          tickerInterval = setInterval(() => {
            useSleepStore.getState().checkExpiration()
          }, 1000)
        }
      },
    }
  )
)

// Visibilitychange listener to avoid background tab throttling drift
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      useSleepStore.getState().checkExpiration()
    }
  })
}
