import { useEffect, type RefObject } from 'react'

export function useRepositionVideo(
  anchorRef: RefObject<HTMLElement | null>,
  isVisible: boolean
) {
  useEffect(() => {
    const container = document.getElementById('yt-player-container')
    if (!container) return

    const updatePosition = () => {
      if (!isVisible || !anchorRef.current) {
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

      const rect = anchorRef.current.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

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
      container.style.borderRadius = '8px'
      container.style.overflow = 'hidden'
    }

    updatePosition()

    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [anchorRef, isVisible])
}

