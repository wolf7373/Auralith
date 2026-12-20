import { useEffect, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useUIStore } from '../../stores/uiStore'
import { useRepositionVideo } from '../../hooks/useRepositionVideo'
import { useFollowAnchorAnimations } from '../../hooks/useFollowAnchorAnimations'
import { useClipVideoToDrawer } from '../../hooks/useClipVideoToDrawer'
import { AutoplayBlockedBanner } from './AutoplayBlockedBanner'
import { VideoPoster } from './VideoPoster'
import { NoOfficialVideoChip } from './NoOfficialVideoChip'

interface VideoPositionControllerProps {
  isVideoMode: boolean
}

const CONTAINER_ID = 'yt-player-container'

const containerExists = () =>
  typeof document !== 'undefined' && document.getElementById(CONTAINER_ID) !== null

/**
 * True once #yt-player-container is in the DOM. YouTubeAdapter.ensurePlayer() can create it
 * asynchronously (after iframe_api loads), after useRepositionVideo's effect already ran and
 * bailed out on the missing container. Flipping this flag re-runs that effect.
 */
function useYtContainerReady(): boolean {
  const [ready, setReady] = useState(containerExists)

  useEffect(() => {
    if (ready) return
    const observer = new MutationObserver(() => check())
    const check = () => {
      if (!containerExists()) return
      observer.disconnect()
      setReady(true)
    }
    observer.observe(document.body, { childList: true })
    // Covers a container appended between render and this effect.
    check()
    return () => observer.disconnect()
  }, [ready])

  return ready
}

/**
 * Always-mounted controller that delegates video container repositioning
 * without unmounting across route transitions (e.g. from main to #/now-playing),
 * and surfaces the AutoplayBlockedBanner when browser autoplay policy blocks playback.
 */
export function VideoPositionController({ isVideoMode }: VideoPositionControllerProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const activeTab = useUIStore((s) => s.activeTab)
  const isQueueOpen = useUIStore((s) => s.isQueueOpen)
  const isYouTube = currentTrack?.sourceType === 'youtube'
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768
  const hasVisibleAnchor = activeTab === 'now-playing' || isQueueOpen || isMobileViewport
  const isVisible = Boolean(isVideoMode && isYouTube && currentTrack && hasVisibleAnchor)
  const containerReady = useYtContainerReady()

  useRepositionVideo(undefined, isVisible && containerReady)
  useFollowAnchorAnimations(isVisible && containerReady)
  useClipVideoToDrawer(isVisible && containerReady)

  return (
    <>
      <VideoPoster active={isVisible && containerReady} />
      <NoOfficialVideoChip active={isVisible && containerReady} />
      <AutoplayBlockedBanner />
    </>
  )
}
