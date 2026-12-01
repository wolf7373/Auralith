import { useEffect } from 'react'
import type { Track } from '../types'
import { usePlayerStore, type PlaybackStatus } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import { isOnline } from '../services/network/onlineStatus'
import { logPlaybackEvent } from '../services/debug/playbackLog'
import { trackIdForms } from '../services/reco/artistKey'

/** Radio tops the queue up when fewer than this many songs are left after the current one. */
export const RADIO_LOW_WATER = 3
export const RADIO_BATCH = 5

interface RadioPlan {
  seed: Track
  /** The queue is empty: Radio starts one after the song that plays on its own. */
  standalone: boolean
}

/**
 * Whether Radio should add songs now, read fresh from the stores. Asked before a fetch and again when its answer
 * arrives. Repeat one/all keeps the user's own loop, so Radio stays out. A song played outside the queue is left
 * alone; an empty queue gets one, unless the user emptied it while this song played (`clearedFor`).
 */
function radioPlan(clearedFor: string | null): RadioPlan | null {
  if (!useSettingsStore.getState().radioEnabled) return null
  const { queue, currentIndex, repeatMode } = useQueueStore.getState()
  const current = usePlayerStore.getState().currentTrack
  if (repeatMode !== 'off' || !current) return null
  if (queue.length === 0) return clearedFor === current.id ? null : { seed: current, standalone: true }
  if (currentIndex < 0 || queue[currentIndex]?.id !== current.id) return null
  if (queue.length - 1 - currentIndex >= RADIO_LOW_WATER) return null
  return { seed: current, standalone: false }
}

const isActive = (status: PlaybackStatus) => status === 'playing' || status === 'loading'

/** Radio (SPEC I2/I3): before the queue runs out, similar songs are appended, never interrupting the current one. */
export function useRadioAutoplay(): void {
  useEffect(() => {
    let disposed = false
    let inFlight = false
    let lastSeedId: string | null = null
    let clearedFor: string | null = null

    const apply = (asked: RadioPlan, tracks: Track[]) => {
      const plan = radioPlan(clearedFor)
      // Things changed while songs were being found (another song, Radio off, repeat on, queue cleared or replaced):
      // the answer is dropped and the next check decides again.
      if (!plan || plan.seed.id !== asked.seed.id) {
        lastSeedId = null
        return
      }
      const qs = useQueueStore.getState()
      const taken = new Set([...qs.queue, plan.seed].flatMap(trackIdForms))
      const fresh = tracks.filter((t) => !trackIdForms(t).some((id) => taken.has(id)))
      if (fresh.length === 0) return
      if (plan.standalone) qs.startQueueWith(plan.seed, fresh)
      else qs.addTracksToQueue(fresh)
      logPlaybackEvent('radio', { id: plan.seed.id, title: plan.seed.title }, `added ${fresh.length}`)
    }

    const check = () => {
      if (disposed || inFlight || !isOnline()) return
      const plan = radioPlan(clearedFor)
      if (!plan || lastSeedId === plan.seed.id) return // one fetch per current song
      inFlight = true
      lastSeedId = plan.seed.id
      void import('../services/reco/radio')
        .then(({ buildRadio }) => buildRadio(plan.seed, { count: RADIO_BATCH }))
        .then((tracks) => {
          if (!disposed) apply(plan, tracks)
        })
        .catch(() => {})
        .finally(() => {
          inFlight = false
          check()
        })
    }

    const unsubQueue = useQueueStore.subscribe((s, p) => {
      if (p.queue.length > 0 && s.queue.length === 0) clearedFor = usePlayerStore.getState().currentTrack?.id ?? null
      check()
    })
    const unsubPlayer = usePlayerStore.subscribe((s, p) => {
      if (s.currentTrack?.id !== p.currentTrack?.id) {
        clearedFor = null
        check()
      } else if (isActive(s.status) && !isActive(p.status)) {
        check()
      }
    })
    const unsubSettings = useSettingsStore.subscribe((s, p) => {
      if (s.radioEnabled && !p.radioEnabled) check()
    })
    // On app start the last song comes back paused: nothing is fetched until it plays.
    if (isActive(usePlayerStore.getState().status)) check()
    return () => {
      disposed = true
      unsubQueue()
      unsubPlayer()
      unsubSettings()
    }
  }, [])
}
