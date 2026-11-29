import { useEffect } from 'react'
import { getUserPauseGeneration, usePlayerStore } from '../stores/playerStore'
import { startKeepAlive, stopKeepAlive } from '../services/background/backgroundKeeper'

const RESUME_TRIES = 3
const RESUME_GAP_MS = 1500

/**
 * Keeps playback alive in the background (user decision 2026-11-29):
 * - keep-alive anchor + wake lock while a track plays or loads; stopped on a user pause, end of queue, error or idle;
 * - if a YouTube song stops while the page is hidden and the user did not pause it (the browser did), play() is
 *   sent again, at most 3 times per hidden spell (the count resets only when the page is visible again).
 * - Local audio is never auto-resumed: it survives lock on its own, and its pauses come from the OS on purpose
 *   (headphones unplugged, a call, another app taking audio). A user pause is never undone.
 */
export function useBackgroundKeepAlive(): void {
  useEffect(() => {
    let pauseGenWhilePlaying = getUserPauseGeneration()
    let resumeTimer: ReturnType<typeof setTimeout> | null = null
    let tries = 0

    const clearResume = () => {
      if (resumeTimer) clearTimeout(resumeTimer)
      resumeTimer = null
    }
    const stopAll = () => {
      clearResume()
      stopKeepAlive()
    }
    const shouldResume = () => {
      const s = usePlayerStore.getState()
      return (
        document.hidden &&
        s.status === 'paused' &&
        s.currentTrack?.sourceType === 'youtube' &&
        getUserPauseGeneration() === pauseGenWhilePlaying
      )
    }

    const tryResume = () => {
      clearResume()
      const status = usePlayerStore.getState().status
      if (status === 'playing' || status === 'loading') return // resumed (or on its way)
      if (!shouldResume()) return stopAll()
      if (tries >= RESUME_TRIES) return stopAll() // gave up: don't keep the anchor looping under a paused UI
      tries++
      void usePlayerStore.getState().play()
      resumeTimer = setTimeout(tryResume, RESUME_GAP_MS)
    }

    const onStatus = (status: string, prev: string) => {
      if (status === prev) return
      if (status === 'playing' || status === 'loading') {
        pauseGenWhilePlaying = getUserPauseGeneration()
        startKeepAlive()
        return
      }
      if (shouldResume()) tryResume() // browser paused it in the background: keep the anchor running and resume
      else stopAll() // paused, ended, error, idle
    }

    const unsubscribe = usePlayerStore.subscribe((s, p) => onStatus(s.status, p.status))
    const onVisibility = () => {
      if (!document.hidden) tries = 0
      const s = usePlayerStore.getState()
      if (s.status === 'playing') startKeepAlive() // re-takes the wake lock when visible again
      else if (shouldResume()) tryResume()
    }
    document.addEventListener('visibilitychange', onVisibility)
    if (usePlayerStore.getState().status === 'playing') startKeepAlive()
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibility)
      stopAll()
    }
  }, [])
}
