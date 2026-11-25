import { useEffect } from 'react'

const CONTAINER_ID = 'yt-player-container'
const ANCHOR_ID = 'video-nowplaying-anchor'
const DRAWER_SELECTOR = '[data-vaul-drawer]'

interface Box {
  top: number
  right: number
  bottom: number
  left: number
}

/** The part of the drawer the anchor can be seen through: its clipping ancestors (scroll areas) up to the drawer. */
export function visibleDrawerArea(anchor: HTMLElement): Box | null {
  const drawer = anchor.closest(DRAWER_SELECTOR)
  if (!drawer) return null
  const box: Box = { top: -Infinity, right: Infinity, bottom: Infinity, left: -Infinity }
  for (let el = anchor.parentElement; el; el = el.parentElement) {
    const cs = getComputedStyle(el)
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      const r = el.getBoundingClientRect()
      box.top = Math.max(box.top, r.top)
      box.right = Math.min(box.right, r.right)
      box.bottom = Math.min(box.bottom, r.bottom)
      box.left = Math.max(box.left, r.left)
    }
    if (el === drawer) break
  }
  return box
}

/** clip-path for a container placed over `anchor` so it only shows inside `area` ('' when nothing is cut). */
export function clipPathFor(anchor: Box, area: Box): string {
  const cut = [area.top - anchor.top, anchor.right - area.right, anchor.bottom - area.bottom, area.left - anchor.left]
    .map((v) => Math.max(0, Math.round(v)))
  return cut.some((v) => v > 0) ? `inset(${cut.map((v) => `${v}px`).join(' ')} round 16px)` : ''
}

/**
 * The video container is position:fixed over the drawer's anchor, so the drawer's scroll areas cannot clip it: when
 * the drawer content scrolls, the video showed above the drawer's top edge. This clips the container (and the chip
 * and poster inside it) to the drawer's visible area, every frame something scrolls, resizes or changes. Playback
 * is not touched: a fully clipped video keeps playing. Outside a drawer (desktop dock / now-playing page) the
 * container has no clip-path, as before. Runs after useRepositionVideo's update in the same frame (registered later).
 */
export function useClipVideoToDrawer(active: boolean): void {
  useEffect(() => {
    const container = document.getElementById(CONTAINER_ID)
    if (!active || !container) return
    let raf = 0
    const apply = (clip: string) => {
      if (container.style.clipPath !== clip) container.style.clipPath = clip
    }
    const update = () => {
      raf = 0
      const anchor = document.getElementById(ANCHOR_ID)
      const area = anchor && visibleDrawerArea(anchor)
      apply(anchor && area ? clipPathFor(anchor.getBoundingClientRect(), area) : '')
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('resize', schedule)
    document.addEventListener('scroll', schedule, true)
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('scroll', schedule, true)
      observer.disconnect()
      apply('')
    }
  }, [active])
}
