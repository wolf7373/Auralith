import { useEffect } from 'react'
import { useLibraryStore } from '../stores/libraryStore'
import { useSyncStore } from '../stores/syncStore'
import { isSyncEnabled, syncConfig, syncNow } from '../services/sync/syncEngine'

const EDIT_DEBOUNCE_MS = 2000
const POLL_MS = 30_000

/** Runs sync (only when this device turned it on): after library edits, every 30s while visible, on return/online. */
export function useCloudSync(): void {
  useEffect(() => {
    const store = useSyncStore.getState()
    if (!syncConfig()) {
      store.setStatus('disabled')
      return
    }
    const run = () => {
      if (isSyncEnabled()) void syncNow()
    }
    if (isSyncEnabled()) run()
    else store.setStatus('off')

    let debounce: ReturnType<typeof setTimeout> | null = null
    const unsubscribe = useLibraryStore.subscribe((s, p) => {
      if (s.playlists === p.playlists && s.likedTracks === p.likedTracks) return
      if (debounce) clearTimeout(debounce)
      debounce = setTimeout(run, EDIT_DEBOUNCE_MS)
    })
    const poll = setInterval(() => {
      if (!document.hidden) run()
    }, POLL_MS)
    const onVisible = () => {
      if (!document.hidden) run()
    }
    const onOffline = () => {
      if (isSyncEnabled()) useSyncStore.getState().setStatus('offline')
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', run)
    window.addEventListener('offline', onOffline)
    return () => {
      unsubscribe()
      if (debounce) clearTimeout(debounce)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', run)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
}
