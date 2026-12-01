import { useEffect, useRef } from 'react'
import { usePlayerStore } from '../stores/playerStore'
import { useUIStore, type ActiveTab } from '../stores/uiStore'
import { stage, useStageFlags, type Mood } from '../stage/stageState'
import { extractAura } from '../utils/auraPalette'
import { getTrackArtwork } from '../utils/trackArtwork'
import { flipMonolith, setAura, setMood, setPlaying } from './director'

export function moodFor(tab: ActiveTab, npOpen: boolean): Mood {
  if (npOpen || tab === 'now-playing') return 'nowplaying'
  if (tab === 'home' || tab === 'search') return tab
  if (tab === 'library' || tab === 'playlist') return 'library'
  return 'other'
}

/** Feeds app state to the stage: cover colours, the slab's cover, play/pause breath, the screen's mood. */
export function useStageSync() {
  const track = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const tab = useUIStore((s) => s.activeTab)
  const npOpen = useStageFlags((s) => s.npOpen)
  const cover = getTrackArtwork(track, 'hq') ?? ''
  const id = track?.id
  const title = track?.title ?? ''
  const artist = track?.artist ?? ''
  const prevId = useRef(id)

  useEffect(() => {
    stage.monolith.cover = cover
    stage.monolith.title = title
    stage.monolith.artist = artist
  }, [cover, title, artist])

  useEffect(() => {
    if (prevId.current && id && id !== prevId.current) flipMonolith()
    prevId.current = id
  }, [id])

  useEffect(() => {
    let alive = true
    void extractAura(cover).then((aura) => {
      if (alive) setAura(aura)
    })
    return () => {
      alive = false
    }
  }, [cover])

  useEffect(() => {
    setPlaying(isPlaying)
  }, [isPlaying])

  useEffect(() => {
    setMood(moodFor(tab, npOpen))
  }, [tab, npOpen])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-np-open', npOpen)
  }, [npOpen])
}
