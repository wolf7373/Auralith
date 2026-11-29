import { useEffect } from 'react'
import { getUserPauseGeneration, usePlayerStore } from '../stores/playerStore'
import { startKeepAlive, stopKeepAlive } from '../services/background/backgroundKeeper'

const RESUME_TRIES = 3
const RESUME_GAP_MS = 1500

/**
 * Keeps playback alive in the background (user decision 2026-11-29):
 * - keep-alive anchor + wake lock while a track plays or loads; stopped on a user pause, error or idle;
 * - if the song stops while the page is hidden and the user did not pause it (the browser did), play() is sent
 *   again, up to 3 times. A user pause (on-screen or lock screen) is never undone.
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
    const userPaused = () => getUserPauseGeneration() !== pauseGenWhilePlaying

    const tryResume = () => {
      clearResume()
      const s = usePlayerStore.getState()
      if (!document.hidden || userPaused() || s.status === 'playing' || !s.currentTrack) return
      if (tries >= RESUME_TRIES) return
      tries++
      void s.play()
      resumeTimer = setTimeout(tryResume, RESUME_GAP_MS)
    }

    const onStatus = (status: string, prev: string) => {
      if (status === prev) return
      if (status === 'playing' || status === 'loading') {
        if (status === 'playing') tries = 0
        pauseGenWhilePlaying = getUserPauseGeneration()
        startKeepAlive()
        return
      }
      if (status === 'paused' && document.hidden && !userPaused()) {
        tryResume() // browser paused it in the background: keep the anchor running and resume
        return
      }
      if (status === 'paused' || status === 'error' || status === 'idle') {
        clearResume()
        stopKeepAlive()
      }
    }

    const unsubscribe = usePlayerStore.subscribe((s, p) => onStatus(s.status, p.status))
    const onVisibility = () => {
      const s = usePlayerStore.getState()
      if (s.status === 'playing') startKeepAlive() // re-takes the wake lock when visible again
      else if (document.hidden && s.status === 'paused' && !userPaused()) tryResume()
    }
    document.addEventListener('visibilitychange', onVisibility)
    if (usePlayerStore.getState().status === 'playing') startKeepAlive()
    return () => {
      unsubscribe()
      clearResume()
      document.removeEventListener('visibilitychange', onVisibility)
      stopKeepAlive()
    }
  }, [])
}
