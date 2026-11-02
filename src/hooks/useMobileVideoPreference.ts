import { useState, useEffect } from 'react'

export function useMobileVideoPreference() {
  const [isVideoMode, setIsVideoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    const isMobile = window.innerWidth < 768
    if (!isMobile) return true // Desktop defaults to video dock visible

    const ua = navigator.userAgent.toLowerCase()
    const isFirefox = ua.includes('firefox') || ua.includes('fxios')
    const isBrave =
      Boolean((navigator as unknown as { brave?: { isBrave?: () => Promise<boolean> } }).brave) ||
      ua.includes('brave')

    // Firefox/Brave mobile defaults to video ON
    return isFirefox || isBrave
  })

  // Detect Brave asynchronously if available
  useEffect(() => {
    const nav = navigator as unknown as { brave?: { isBrave?: () => Promise<boolean> } }
    if (nav.brave && typeof nav.brave.isBrave === 'function') {
      nav.brave.isBrave().then((braveResult) => {
        if (braveResult && window.innerWidth < 768) {
          setIsVideoMode(true)
        }
      }).catch(() => {})
    }
  }, [])

  return [isVideoMode, setIsVideoMode] as const
}

