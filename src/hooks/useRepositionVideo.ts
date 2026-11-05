import { useEffect, type RefObject } from 'react'

/**
 * Positions the singleton YouTube player iframe container (#yt-player-container)
 * over the active anchor element without remounting or reloading the iframe.
 *
 * Anchor Priority:
 * 1. #video-nowplaying-anchor (Now Playing full view or mobile sheet)
 * 2. #video-dock-anchor (Side dock view)
 * 3. anchorRef.current (Fallback ref passed by caller)
 *
 * When audio-mode is active (isVisible = false) or no anchor is visible,
 * the container is parked off-view (0.001 opacity, zIndex -1, bottom/right 0)
 * ensuring uninterrupted audio decoding in Chrome/Safari.
 *
 * Events are coalesced to at most one layout calculation per animation frame (rAF)
 * following a strict read-first, write-after layout phase pattern.
 */
export function useRepositionVideo(
  anchorRef?: RefObject<HTMLElement | null>,
  isVisible: boolean = true
) {
  useEffect(() => {
    const container = document.getElementById('yt-player-container')
    if (!container) return

    let rafId: number | null = null

    const getActiveAnchor = (): HTMLElement | null => {
      // 1. High priority: Now Playing view anchor
      const nowPlaying = document.getElementById('video-nowplaying-anchor')
      if (nowPlaying && nowPlaying.isConnected) {
        const r = nowPlaying.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) return nowPlaying
      }

      // 2. Dock view anchor
      const dock = document.getElementById('video-dock-anchor')
      if (dock && dock.isConnected) {
        const r = dock.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) return dock
      }

      // 3. Fallback to passed ref
      if (anchorRef?.current && anchorRef.current.isConnected) {
        const r = anchorRef.current.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) return anchorRef.current
      }

      return null
    }

    const updatePosition = () => {
      // PHASE 1: READS (No style mutations)
      const isFullscreen = document.fullscreenElement === container
      if (isFullscreen) return

      const targetAnchor = getActiveAnchor()
      const rect = isVisible && targetAnchor ? targetAnchor.getBoundingClientRect() : null
      const hasValidAnchor = Boolean(rect && rect.width > 0 && rect.height > 0)

      // PHASE 2: WRITES (Batched style mutations)
      if (!isVisible || !hasValidAnchor || !rect) {
        // Keep in DOM viewport behind app background without hiding or unmounting
        container.style.position = 'fixed'
        container.style.top = ''
        container.style.left = ''
        container.style.bottom = '0px'
        container.style.right = '0px'
        container.style.width = '200px'
        container.style.height = '112px'
        container.style.opacity = '0.001'
        container.style.pointerEvents = 'none'
        container.style.zIndex = '-1'
        container.style.borderRadius = '0px'
        return
      }

      container.style.position = 'fixed'
      container.style.bottom = ''
      container.style.right = ''
      container.style.top = `${rect.top}px`
      container.style.left = `${rect.left}px`
      container.style.width = `${rect.width}px`
      container.style.height = `${rect.height}px`
      container.style.opacity = '1'
      container.style.pointerEvents = 'auto'
      container.style.zIndex = '30'
      container.style.borderRadius = '16px'
      container.style.overflow = 'hidden'
    }

    const scheduleUpdate = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        updatePosition()
      })
    }

    // Initial immediate positioning
    updatePosition()

    window.addEventListener('resize', scheduleUpdate)
    window.addEventListener('scroll', scheduleUpdate, true)

    // MutationObserver detects view changes (route navigation, drawer toggles) immediately
    let observer: MutationObserver | null = null
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        scheduleUpdate()
      })
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden'],
      })
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      window.removeEventListener('resize', scheduleUpdate)
      window.removeEventListener('scroll', scheduleUpdate, true)
      if (observer) observer.disconnect()
    }
  }, [anchorRef, isVisible])
}
