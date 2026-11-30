import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { usePlayerStore } from '../../stores/playerStore'
import { BANDS, type AudioFeed } from '../../services/visualizer/audioFeed'
import { pixelRatioFor, type QualityPreset, type SceneId } from '../../services/visualizer/quality'
import { createRenderLoop } from './renderLoop'
import { readThemeColors, type SceneFactory } from './scenes/types'
import { createVinylScene } from './scenes/vinylScene'
import { createParticleWaveScene } from './scenes/particleWaveScene'
import { createCyberTunnelScene } from './scenes/cyberTunnelScene'

const SCENES: Record<SceneId, SceneFactory> = {
  vinyl: createVinylScene,
  wave: createParticleWaveScene,
  tunnel: createCyberTunnelScene,
}

interface Props {
  scene: SceneId
  quality: QualityPreset
  feed: AudioFeed
  onFps: (fps: number) => void
  /** WebGL could not start or the context was lost: the parent switches to the 2D fallback. */
  onFail: () => void
}

/** Three.js canvas for one scene; rebuilt when the scene or the quality preset changes. */
export function ThreeStage({ scene: sceneId, quality, feed, onFps, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const cb = useRef({ onFps, onFail })
  cb.current = { onFps, onFail }

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, alpha: true, powerPreference: 'high-performance' })
    } catch (err) {
      console.warn('[studio] WebGL failed, using 2D:', err)
      cb.current.onFail()
      return
    }
    renderer.setPixelRatio(pixelRatioFor(quality))
    renderer.domElement.dataset.testid = 'viz-webgl'
    renderer.domElement.style.display = 'block'
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100)
    const viz = SCENES[sceneId]({ scene, camera, quality, colors: readThemeColors() })
    const bands = new Float32Array(BANDS)

    const resize = () => {
      const w = Math.max(1, el.clientWidth)
      const h = Math.max(1, el.clientHeight)
      renderer.setSize(w, h, true)
      camera.aspect = w / h
      camera.zoom = Math.min(1, Math.max(0.45, camera.aspect / 1.35)) // portrait phones: pull back so the scene fits
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    const loop = createRenderLoop(
      (dt) => {
        const playing = usePlayerStore.getState().status === 'playing'
        const energy = feed.read(dt, playing, bands)
        viz.update(dt, bands, energy, playing)
        renderer.render(scene, camera)
      },
      (fps) => {
        el.dataset.fps = String(fps)
        cb.current.onFps(fps)
      }
    )
    const lost = (e: Event) => {
      e.preventDefault()
      loop.stop()
      cb.current.onFail()
    }
    renderer.domElement.addEventListener('webglcontextlost', lost)
    loop.start()

    return () => {
      loop.stop()
      ro.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      viz.dispose()
      renderer.dispose()
      renderer.forceContextLoss() // free the GL context now; rapid switches would otherwise hit the browser's context limit
      renderer.domElement.remove()
    }
  }, [sceneId, quality, feed])

  return <div ref={host} data-testid="viz-host" data-quality={quality.id} className="absolute inset-0" />
}
