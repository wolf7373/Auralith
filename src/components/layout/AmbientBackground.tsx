import { useState, useEffect } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { extractDominantColor } from '../../utils/colorExtractor'
import { colorTokens } from '../../styles/tokens'

const DEFAULT_AURORA_GLOW = colorTokens.accentGlow

export function AmbientBackground() {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const [activeColor, setActiveColor] = useState<string>(DEFAULT_AURORA_GLOW)

  useEffect(() => {
    if (!currentTrack?.thumbnailUrl) {
      setActiveColor(DEFAULT_AURORA_GLOW)
      return
    }

    let isCancelled = false
    extractDominantColor(currentTrack.thumbnailUrl).then((color) => {
      if (!isCancelled) {
        setActiveColor(color)
      }
    })
    return () => {
      isCancelled = true
    }
  }, [currentTrack?.thumbnailUrl])

  return (
    <div
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="aurora-dynamic absolute -top-[20%] left-1/2 -translate-x-1/2 w-[650px] h-[650px] rounded-full blur-[140px] opacity-75 transition-colors duration-[600ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${activeColor} 0%, rgba(11, 10, 18, 0) 70%)`,
        }}
      />
      <div
        className="aurora-dynamic absolute top-[40%] -right-[10%] w-[500px] h-[500px] rounded-full blur-[160px] opacity-45 transition-colors duration-[600ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${activeColor} 0%, rgba(11, 10, 18, 0) 70%)`,
        }}
      />
    </div>
  )
}
