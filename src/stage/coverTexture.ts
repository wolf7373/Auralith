import { CanvasTexture, LinearFilter, Texture, TextureLoader, Vector4 } from 'three'
import { stage } from './stageState'

const loader = new TextureLoader()
loader.setCrossOrigin('anonymous')

/** Square crop of a cover. YouTube hqdefault/mqdefault thumbnails are 4:3 with letterbox bars around a 16:9 frame. */
export function cropFor(texture: Texture, url: string): Vector4 {
  const img = texture.image as { width?: number; height?: number } | undefined
  const w = img?.width || 1
  const h = img?.height || 1
  let frameH = 1
  if (url.includes('ytimg.com') && Math.abs(w / h - 4 / 3) < 0.02) frameH = 0.75 // 16:9 frame inside 4:3
  const frameAspect = (w / h) * (1 / frameH) // width / height of the visible frame
  if (frameAspect >= 1) {
    const cw = 1 / frameAspect
    return new Vector4((1 - cw) / 2, (1 - frameH) / 2, cw, frameH)
  }
  const ch = frameH * frameAspect
  return new Vector4(0, (1 - ch) / 2, 1, ch)
}

function cssVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

/** A cover drawn from the title (local files without art): aura gradient and the title in Unbounded. */
export function typeCover(title: string, artist: string): Texture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const [a1, a2, a3] = stage.aura.map(({ r, g, b }) => `rgb(${r * 255}, ${g * 255}, ${b * 255})`)
  const grad = ctx.createLinearGradient(0, 0, size, size)
  grad.addColorStop(0, a1!)
  grad.addColorStop(0.55, a2!)
  grad.addColorStop(1, a3!)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = 'rgba(5, 5, 7, 0.55)'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = cssVar('--text-primary', 'white')
  ctx.font = `800 ${title.length > 14 ? 54 : 72}px Unbounded, Poppins, sans-serif`
  ctx.textBaseline = 'top'
  const words = title.split(/\s+/).slice(0, 6)
  let line = ''
  let y = 48
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > size - 96 && line) {
      ctx.fillText(line, 48, y)
      y += title.length > 14 ? 62 : 82
      line = word
    } else line = test
  }
  ctx.fillText(line, 48, y)
  ctx.font = '600 28px Poppins, sans-serif'
  ctx.fillStyle = cssVar('--text-secondary', 'white')
  ctx.fillText(artist.slice(0, 30), 48, size - 84)
  // Colours stay in sRGB end to end (the stage shaders output what they sample), so no colour-space decode here.
  return new CanvasTexture(canvas)
}

/** Loads a cover texture; falls back to a typographic cover when there is no art or it can't be read. */
export function loadCover(url: string, title: string, artist: string): Promise<{ texture: Texture; crop: Vector4 }> {
  const square = new Vector4(0, 0, 1, 1)
  if (!url) return Promise.resolve({ texture: typeCover(title, artist), crop: square })
  return new Promise((resolve) => {
    loader.load(
      url,
      (texture) => {
        texture.minFilter = LinearFilter
        texture.generateMipmaps = false
        resolve({ texture, crop: cropFor(texture, url) })
      },
      undefined,
      () => resolve({ texture: typeCover(title, artist), crop: square })
    )
  })
}
