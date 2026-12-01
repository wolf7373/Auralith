import { useEffect } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { classifyListen, recordListen } from '../services/reco/listenSignals'

/**
 * Records how each song was heard (streamed / partly / skipped) when the next one starts.
 * A song that never started playing (load error, skipped while loading by the app) is not counted.
 */
export function useListenSignals(): void {
  useEffect(() => {
    let tracked = usePlayerStore.getState().currentTrack
    let started = usePlayerStore.getState().status === 'playing'
    let ended = false
    let maxTime = 0

    const flush = () => {
      if (!tracked || !started) return
      const duration = usePlayerStore.getState().duration || tracked.duration || 0
      recordListen({
        id: tracked.id,
        artist: tracked.artist,
        outcome: classifyListen(maxTime, duration, ended),
        at: Date.now(),
      })
    }

    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      const changed = state.currentTrack?.id !== tracked?.id
      if (changed) {
        flush()
        tracked = state.currentTrack
        started = false
        ended = false
        maxTime = 0
      }
      if (!tracked) return
      if (state.status === 'playing') started = true
      if (state.status === 'ended' && (changed || prev.status !== 'ended')) ended = true
      // On the update that switches songs, currentTime can still be the old song's position.
      if (!changed && started && state.currentTime > maxTime) maxTime = state.currentTime
    })
    return unsubscribe
  }, [])
}
