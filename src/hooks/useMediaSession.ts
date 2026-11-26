import { useEffect } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { createMediaSessionSync, mediaSessionActions } from '../services/mediaSession/mediaSession'

/**
 * Lock screen / notification controls (MediaSession) for local audio and YouTube alike. Driven by a playerStore
 * subscription, not by the adapters: every store change is mirrored at once (track change, play/pause, seek), and
 * everything is re-sent when the tab becomes visible again.
 */
export function useMediaSession(): void {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
    const session = navigator.mediaSession
    const sync = createMediaSessionSync(session)
    const resync = () => sync(usePlayerStore.getState(), true)
    const actions = mediaSessionActions(resync)
    for (const [action, handler] of Object.entries(actions)) {
      try {
        session.setActionHandler(action as MediaSessionAction, handler)
      } catch {
        // action not supported by this browser
      }
    }
    resync()
    const unsubscribe = usePlayerStore.subscribe((s) => sync(s, false))
    const onVisibility = () => {
      if (!document.hidden) resync()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibility)
      for (const action of Object.keys(actions)) {
        try {
          session.setActionHandler(action as MediaSessionAction, null)
        } catch {
          // ignore
        }
      }
    }
  }, [])
}
