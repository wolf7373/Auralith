import { useEffect } from 'react'
import { useMediaSession } from '../../hooks/useMediaSession'
import { useBackgroundKeepAlive } from '../../hooks/useBackgroundKeepAlive'
import { useCloudSync } from '../../hooks/useCloudSync'
import { UpdateAvailableToast } from './UpdateAvailableToast'

/**
 * App-wide lifecycle: lock-screen controls (MediaSession), the "new version" toast, and a re-measure when the tab
 * comes back: layout can change while hidden (rotation, browser UI) without the video/poster positioning code
 * (resize + rAF driven) having run, so a resize is dispatched once visible to put the video back on its anchor.
 */
export function AppLifecycle() {
  useMediaSession()
  useBackgroundKeepAlive()
  useCloudSync()

  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) window.dispatchEvent(new Event('resize'))
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  return <UpdateAvailableToast />
}
