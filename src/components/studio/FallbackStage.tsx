import { useEffect, useRef } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { BANDS, type AudioFeed } from '../../services/visualizer/audioFeed'
import { pixelRatioFor, type QualityPreset } from '../../services/visualizer/quality'
import { createRenderLoop } from './renderLoop'

interface Props {
  quality: QualityPreset
  feed: AudioFeed
  onFps: (fps: number) => void
}

/** Light 2D canvas (SPEC D4): used when WebGL is missing or fails, or when the user picks the light mode. */
export function FallbackStage({ quality, feed, onFps }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const fpsCb = useRef(onFps)
  fpsCb.current = onFps

  useEffect(() => {
    const c = canvas.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const css = getComputedStyle(document.documentElement)
    const primary = css.getPropertyValue('--color-primary').trim() || 'violet'
    const accent = css.getPropertyValue('--accent-primary').trim() || 'deepskyblue'
    const bands = new Float32Array(BANDS)
    const ratio = Math.min(1, pixelRatioFor(quality))
    const bars = quality.id === 'low' ? 32 : BANDS

    const loop = createRenderLoop(
      (dt) => {
        const w = Math.max(1, Math.round(c.clientWidth * ratio))
        const h = Math.max(1, Math.round(c.clientHeight * ratio))
        if (c.width !== w || c.height !== h) {
          c.width = w
          c.height = h
        }
        const playing = usePlayerStore.getState().status === 'playing'
        const energy = feed.read(dt, playing, bands)
        g.clearRect(0, 0, w, h)
        const cx = w / 2
        const cy = h / 2
        const r = Math.min(w, h) * (0.18 + energy * 0.04)
        g.beginPath()
        g.arc(cx, cy, r, 0, Math.PI * 2)
        g.strokeStyle = primary
        g.lineWidth = Math.max(2, r * 0.06)
        g.stroke()
        g.fillStyle = accent
        for (let i = 0; i < bars; i++) {
          const v = bands[Math.floor((i / bars) * BANDS)] ?? 0
          const a = (i / bars) * Math.PI * 2 - Math.PI / 2
          const len = r * 0.15 + v * Math.max(0, Math.min(w, h) / 2 - r * 1.12 - r * 0.25) // stays inside the canvas
          g.save()
          g.translate(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12)
          g.rotate(a + Math.PI / 2)
          g.fillRect(-2 * ratio, -len, 4 * ratio, len)
          g.restore()
        }
      },
      (fps) => {
        c.dataset.fps = String(fps)
        fpsCb.current(fps)
      }
    )
    loop.start()
    return () => loop.stop()
  }, [quality, feed])

  return <canvas ref={canvas} data-testid="viz-fallback" data-quality={quality.id} className="absolute inset-0 w-full h-full" />
}
