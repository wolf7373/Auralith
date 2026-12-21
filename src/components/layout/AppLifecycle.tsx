import { useEffect } from 'react'
import { useMediaSession } from '../../hooks/useMediaSession'
import { useBackgroundKeepAlive } from '../../hooks/useBackgroundKeepAlive'
import { useCloudSync } from '../../hooks/useCloudSync'
import { useListenSignals } from '../../hooks/useListenSignals'
import { useRadioAutoplay } from '../../hooks/useRadioAutoplay'
import { logPlaybackEvent } from '../../services/debug/playbackLog'
import { UpdateAvailableToast } from './UpdateAvailableToast'

/**
 * App-wide lifecycle: lock-screen controls (MediaSession), listening signals + Radio, the "new version" toast, and a re-measure when the tab
 * comes back: layout can change while hidden (rotation, browser UI) without the video/poster positioning code
 * (resize + rAF driven) having run, so a resize is dispatched once visible to put the video back on its anchor.
 */
export function AppLifecycle() {
  useMediaSession()
  useBackgroundKeepAlive()
  useCloudSync()
  useListenSignals()
  useRadioAutoplay()

  useEffect(() => {
    const onVisibility = () => {
      logPlaybackEvent('visibility', undefined, document.visibilityState)
      if (!document.hidden) window.dispatchEvent(new Event('resize'))
    }
    const onPageHide = () => logPlaybackEvent('lifecycle', undefined, 'pagehide')
    const onPageShow = () => logPlaybackEvent('lifecycle', undefined, 'pageshow')
    const onFreeze = () => logPlaybackEvent('lifecycle', undefined, 'freeze')
    const onResume = () => logPlaybackEvent('lifecycle', undefined, 'resume')
    const onOnline = () => logPlaybackEvent('online')
    const onOffline = () => logPlaybackEvent('offline')

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('freeze', onFreeze)
    document.addEventListener('resume', onResume)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('freeze', onFreeze)
      document.removeEventListener('resume', onResume)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return <UpdateAvailableToast />
}
