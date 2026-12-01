import { useEffect } from 'react'

/** The anchors useRepositionVideo places the video over (Now Playing / mobile drawer, then the desktop dock). */
const ANCHOR_IDS = ['video-nowplaying-anchor', 'video-dock-anchor'] as const
const FOLLOW_MS = 1000
const START_EVENTS = ['animationstart', 'transitionrun'] as const

/**
 * The mobile now-playing drawer slides up with a CSS animation: the video anchor moves without a DOM mutation,
 * scroll or resize, so useRepositionVideo leaves the video where the slide began (seen at 390x844: an empty box
 * for ~0.75s after the drawer opened). While an animation or transition runs on an element holding the anchor,
 * this sends a non-bubbling "scroll" event every frame: useRepositionVideo's capture-phase scroll listener
 * re-reads the anchor's rect, and bubble-phase window scroll listeners (search paging) do not see it.
 * Only animations on an element that holds an anchor count: with no anchor on the page (BUG-036) a hover
 * transition anywhere used to start the loop.
 */
export function useFollowAnchorAnimations(active: boolean): void {
  useEffect(() => {
    if (!active) return
    let until = 0
    let raf = 0
    const tick = () => {
      document.documentElement.dispatchEvent(new Event('scroll'))
      raf = performance.now() < until ? requestAnimationFrame(tick) : 0
    }
    const onStart = (e: Event) => {
      const target = e.target
      if (!(target instanceof Node)) return
      const movesAnchor = ANCHOR_IDS.some((id) => {
        const anchor = document.getElementById(id)
        return anchor !== null && target.contains(anchor)
      })
      if (!movesAnchor) return
      until = performance.now() + FOLLOW_MS
      if (!raf) raf = requestAnimationFrame(tick)
    }
    START_EVENTS.forEach((type) => document.addEventListener(type, onStart, true))
    return () => {
      START_EVENTS.forEach((type) => document.removeEventListener(type, onStart, true))
      cancelAnimationFrame(raf)
    }
  }, [active])
}
