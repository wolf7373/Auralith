import { useEffect, useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useStudioStore } from '../../stores/studioStore'
import { AudioFeed, canUseLiveFft, connectLiveFft, liveFftRunning, type VizMode } from '../../services/visualizer/audioFeed'

/**
 * One audio feed per open Studio; follows the current track and reports the honest mode for the badge.
 * Live FFT is wired only when the user turned it on (opt-in) and a local file plays. The badge re-checks every
 * second, so a context the browser stopped shows "Beat Simulation" again instead of a frozen "Live FFT".
 */
export function useStudioFeed(): { feed: AudioFeed; mode: VizMode } {
  const [feed] = useState(() => new AudioFeed())
  const [mode, setMode] = useState<VizMode>('sim')
  const track = usePlayerStore((s) => s.currentTrack)
  const optIn = useStudioStore((s) => s.liveFft)

  useEffect(() => {
    let alive = true
    const shown = (): VizMode => (feed.mode === 'live' && liveFftRunning() ? 'live' : 'sim')
    feed.setTrack(track, false)
    setMode(feed.mode)
    if (optIn && canUseLiveFft(track)) {
      void connectLiveFft().then((ok) => {
        if (!alive) return
        feed.setTrack(track, ok)
        setMode(shown())
      })
    }
    const timer = setInterval(() => setMode(shown()), 1000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [feed, track, optIn])

  return { feed, mode }
}
