import { usePlayerStore } from '../../stores/playerStore'
import { useRepositionVideo } from '../../hooks/useRepositionVideo'
import { AutoplayBlockedBanner } from './AutoplayBlockedBanner'

interface VideoPositionControllerProps {
  isVideoMode: boolean
}

/**
 * Always-mounted controller that delegates video container repositioning
 * without unmounting across route transitions (e.g. from main to #/now-playing),
 * and surfaces the AutoplayBlockedBanner when browser autoplay policy blocks playback.
 */
export function VideoPositionController({ isVideoMode }: VideoPositionControllerProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isYouTube = currentTrack?.sourceType === 'youtube'
  const isVisible = Boolean(isVideoMode && isYouTube && currentTrack)

  useRepositionVideo(undefined, isVisible)

  return <AutoplayBlockedBanner />
}
