import { FastAverageColor } from 'fast-average-color'

export type Aura = [string, string, string]
type Rgb = [number, number, number]

/** Marigold, Peacock, Rani: the aura when nothing is playing or the cover can't be read. */
export const FALLBACK_AURA: Aura = ['#ffb020', '#12c2b0', '#ff3d8b']

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function rgbToHsl([r, g, b]: Rgb): Rgb {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [h * 60, s, l]
}

export function hslToHex([h, s, l]: Rgb): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const n = parseInt(hex.replace('#', ''), 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}

/**
 * Makes three sampled cover colours usable as an aura: vivid, lightness 58-72% (Void text on them stays readable)
 * and at least 24 degrees apart in hue. A grey cover stays silver instead of being forced into colour.
 */
export function vividAura(samples: Rgb[]): Aura {
  const hsl = samples.map(rgbToHsl)
  const grey = hsl.every(([, s]) => s < 0.12)
  return hsl.map(([h, s, l], i) => {
    let hue = h
    for (let j = 0; j < i; j++) {
      const prev = hsl[j]![0]
      const dist = Math.abs(((hue - prev + 540) % 360) - 180)
      if (!grey && dist < 24) hue = (prev + (i === 1 ? 28 : -34) + 360) % 360
    }
    if (!grey) hsl[i]![0] = hue
    const sat = grey ? clamp(s, 0.04, 0.12) : clamp(s * 1.25, 0.58, 0.92)
    return hslToHex([hue, sat, clamp(l, 0.58, 0.72)])
  }) as Aura
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    const timer = setTimeout(() => reject(new Error('cover timeout')), 2500)
    img.onload = () => {
      clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      clearTimeout(timer)
      reject(new Error('cover failed'))
    }
    img.src = url
  })
}

/** Reads three colours (left, middle, right of the cover, letterbox bars skipped) and returns a vivid aura. */
export async function extractAura(url: string | undefined | null): Promise<Aura> {
  if (!url || typeof window === 'undefined') return FALLBACK_AURA
  const fac = new FastAverageColor()
  try {
    const img = await loadImage(url)
    const w = img.naturalWidth
    const h = img.naturalHeight
    const top = Math.round(h * 0.15)
    const height = Math.round(h * 0.7)
    const third = Math.floor(w / 3)
    const samples = [0, 1, 2].map((i) => {
      const c = fac.getColor(img, {
        left: i * third,
        top,
        width: third,
        height,
        algorithm: 'dominant',
        ignoredColor: [
          [0, 0, 0, 255, 28],
          [255, 255, 255, 255, 24],
        ],
        silent: true,
      })
      if (c.error) throw c.error
      return [c.value[0], c.value[1], c.value[2]] as Rgb
    })
    return vividAura(samples)
  } catch {
    return FALLBACK_AURA
  } finally {
    fac.destroy()
  }
}
