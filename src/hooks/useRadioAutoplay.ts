import { useEffect } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import { isOnline } from '../services/network/onlineStatus'
import { logPlaybackEvent } from '../services/debug/playbackLog'

/** Radio tops the queue up when fewer than this many songs are left after the current one. */
export const RADIO_LOW_WATER = 3
export const RADIO_BATCH = 5

/**
 * Radio (SPEC I2/I3): before the queue runs out, similar songs are appended, never interrupting the current one.
 * Repeat one/all keeps the user's own loop, so Radio stays out. One fetch per current song.
 * A song played outside a queue (current song not in the queue) is left alone, except when the queue is empty.
 */
export function useRadioAutoplay(): void {
  useEffect(() => {
    let inFlight = false
    let lastSeedId: string | null = null

    const check = () => {
      if (inFlight || !useSettingsStore.getState().radioEnabled || !isOnline()) return
      const { queue, currentIndex, repeatMode } = useQueueStore.getState()
      const current = usePlayerStore.getState().currentTrack
      if (repeatMode !== 'off' || !current || lastSeedId === current.id) return
      // A song played on its own (Play again, a pasted link) with an empty queue: Radio starts a queue after it.
      const standalone = queue.length === 0
      if (!standalone) {
        if (currentIndex < 0 || queue[currentIndex]?.id !== current.id) return
        if (queue.length - 1 - currentIndex >= RADIO_LOW_WATER) return
      }

      inFlight = true
      lastSeedId = current.id
      void import('../services/reco/radio')
        .then(({ buildRadio }) => buildRadio(current, { count: RADIO_BATCH }))
        .then((tracks) => {
          // The user moved on while songs were being found: the next check seeds from the new song instead.
          if (usePlayerStore.getState().currentTrack?.id !== current.id) return
          const qs = useQueueStore.getState()
          const inQueue = new Set(qs.queue.map((t) => t.id))
          const fresh = tracks.filter((t) => !inQueue.has(t.id))
          if (fresh.length === 0) return
          if (standalone && qs.queue.length === 0) qs.setQueue([current, ...fresh], 0)
          else if (!standalone) fresh.forEach((t) => useQueueStore.getState().addToQueue(t))
          else return
          logPlaybackEvent('radio', { id: current.id, title: current.title }, `added ${fresh.length}`)
        })
        .catch(() => {})
        .finally(() => {
          inFlight = false
          check()
        })
    }

    const unsubQueue = useQueueStore.subscribe(check)
    const unsubPlayer = usePlayerStore.subscribe((s, p) => {
      if (s.currentTrack?.id !== p.currentTrack?.id) check()
    })
    const unsubSettings = useSettingsStore.subscribe((s, p) => {
      if (s.radioEnabled && !p.radioEnabled) check()
    })
    check()
    return () => {
      unsubQueue()
      unsubPlayer()
      unsubSettings()
    }
  }, [])
}
