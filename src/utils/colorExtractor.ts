const DEFAULT_GLOW = 'rgba(123, 97, 255, 0.25)'

export async function extractDominantColor(imageUrl?: string | null): Promise<string> {
  if (!imageUrl || typeof window === 'undefined') {
    return DEFAULT_GLOW
  }

  return new Promise<string>((resolve) => {
    try {
      const img = new Image()
      img.crossOrigin = 'anonymous'

      // Safety timeout after 1.5s
      const timer = setTimeout(() => {
        resolve(DEFAULT_GLOW)
      }, 1500)

      img.onload = () => {
        clearTimeout(timer)
        try {
          const canvas = document.createElement('canvas')
          const size = 24
          canvas.width = size
          canvas.height = size
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            resolve(DEFAULT_GLOW)
            return
          }

          ctx.drawImage(img, 0, 0, size, size)
          const data = ctx.getImageData(0, 0, size, size).data

          let bestR = 123
          let bestG = 97
          let bestB = 255
          let maxScore = -1

          for (let i = 0; i < data.length; i += 4) {
            const r = data[i]
            const g = data[i + 1]
            const b = data[i + 2]
            const a = data[i + 3]

            if (r === undefined || g === undefined || b === undefined || a === undefined) continue
            if (a < 128) continue

            const max = Math.max(r, g, b)
            const min = Math.min(r, g, b)
            const saturation = max === 0 ? 0 : (max - min) / max
            const brightness = max / 255

            // Filter out near black, near white, or plain gray
            if (brightness < 0.15 || brightness > 0.95 || saturation < 0.2) continue

            // Score favors rich saturation with balanced brightness
            const score = saturation * (1 - Math.abs(brightness - 0.5))
            if (score > maxScore) {
              maxScore = score
              bestR = r
              bestG = g
              bestB = b
            }
          }

          resolve(`rgba(${bestR}, ${bestG}, ${bestB}, 0.18)`)
        } catch {
          // Canvas tainted or CORS restriction — fail silently to default
          resolve(DEFAULT_GLOW)
        }
      }

      img.onerror = () => {
        clearTimeout(timer)
        resolve(DEFAULT_GLOW)
      }

      img.src = imageUrl
    } catch {
      resolve(DEFAULT_GLOW)
    }
  })
}
