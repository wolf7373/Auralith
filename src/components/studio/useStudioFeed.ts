import { useEffect, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { AudioFeed, canUseLiveFft, connectLiveFft, type VizMode } from '../../services/visualizer/audioFeed'

/** One audio feed per open Studio; follows the current track and reports the honest mode for the badge. */
export function useStudioFeed(): { feed: AudioFeed; mode: VizMode } {
  const [feed] = useState(() => new AudioFeed())
  const [mode, setMode] = useState<VizMode>('sim')
  const track = usePlayerStore((s) => s.currentTrack)

  useEffect(() => {
    let alive = true
    feed.setTrack(track, false)
    setMode(feed.mode)
    if (canUseLiveFft(track)) {
      void connectLiveFft().then((ok) => {
        if (!alive) return
        feed.setTrack(track, ok)
        setMode(feed.mode)
      })
    }
    return () => {
      alive = false
    }
  }, [feed, track])

  return { feed, mode }
}
