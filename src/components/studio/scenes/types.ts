import * as THREE from 'three'
import type { QualityPreset } from '../../../services/visualizer/quality'

export interface SceneCtx {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  quality: QualityPreset
  colors: ThemeColors
}

export interface VizScene {
  /** dt seconds, bands 0..1 (low → high), energy 0..1, playing = the song is playing. */
  update(dt: number, bands: Float32Array, energy: number, playing: boolean): void
  dispose(): void
}

export type SceneFactory = (ctx: SceneCtx) => VizScene

export interface ThemeColors {
  primary: THREE.Color
  accent: THREE.Color
  text: THREE.Color
  muted: THREE.Color
}

/** Colours come from the app's CSS variables (no hex in components); a missing variable falls back to a named colour. */
export function readThemeColors(el: Element = document.documentElement): ThemeColors {
  const css = getComputedStyle(el)
  const pick = (name: string, fallback: string) => {
    const c = new THREE.Color(fallback)
    const v = css.getPropertyValue(name).trim()
    if (v) {
      try {
        c.setStyle(v)
      } catch {
        // unsupported colour syntax: keep the fallback
      }
    }
    return c
  }
  return {
    primary: pick('--color-primary', 'violet'),
    accent: pick('--accent-primary', 'deepskyblue'),
    text: pick('--text-primary', 'white'),
    muted: pick('--text-muted', 'gray'),
  }
}

/** Frees every geometry and material under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mat = m.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
    else mat?.dispose()
  })
  root.removeFromParent()
}

/** Average of bands[from..to) as 0..1. */
export function bandAvg(bands: Float32Array, from: number, to: number): number {
  let s = 0
  for (let i = from; i < to; i++) s += bands[i] ?? 0
  return s / Math.max(1, to - from)
}
