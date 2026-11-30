/** Studio quality presets (Phase 8): particle count, tunnel rings and canvas resolution change with the preset. */
export type QualityId = 'low' | 'medium' | 'high'
export type SceneId = 'vinyl' | 'wave' | 'tunnel'

export interface QualityPreset {
  id: QualityId
  /** Canvas resolution multiplier (applied on top of the CSS size). */
  pixelRatio: number
  particles: number
  rings: number
  antialias: boolean
}

export const QUALITY: Record<QualityId, QualityPreset> = {
  low: { id: 'low', pixelRatio: 0.6, particles: 1600, rings: 24, antialias: false },
  medium: { id: 'medium', pixelRatio: 1, particles: 4900, rings: 40, antialias: true },
  high: { id: 'high', pixelRatio: 2, particles: 12100, rings: 64, antialias: true },
}

/** Never above the screen's own density: "high" on a 1x laptop screen renders at 1x. */
export function pixelRatioFor(q: QualityPreset, deviceRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1): number {
  return Math.min(q.pixelRatio, deviceRatio)
}

let webgl: boolean | null = null

/** True when this browser can make a WebGL context (checked once). */
export function hasWebGL(): boolean {
  if (webgl !== null) return webgl
  try {
    const c = document.createElement('canvas')
    const gl = window.WebGLRenderingContext ? c.getContext('webgl2') || c.getContext('webgl') : null
    webgl = !!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // the probe must not hold a context slot
  } catch {
    webgl = false
  }
  return webgl
}

/** Tests only. */
export function __resetWebGLCheck(value: boolean | null = null): void {
  webgl = value
}
