export interface ParsedAudioFileName {
  title: string
  artist: string
}

export function parseAudioFileName(filename: string): ParsedAudioFileName {
  // Strip extension
  const withoutExt = filename.replace(/\.(mp3|wav|m4a|flac|aac|ogg|opus)$/i, '').trim()

  // Match "Artist - Title" or "Artist - Song Title"
  const dashMatch = withoutExt.match(/^([^-]+)\s*-\s*(.+)$/)
  if (dashMatch && dashMatch[1] && dashMatch[2]) {
    const artist = dashMatch[1].trim()
    const title = dashMatch[2].trim()
    if (artist && title) {
      return { artist, title }
    }
  }

  return {
    title: withoutExt || 'Unknown Track',
    artist: 'Local Audio',
  }
}

export async function extractAudioDuration(blob: Blob): Promise<number> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return 0
  }

  return new Promise<number>((resolve) => {
    let objectUrl = ''
    try {
      objectUrl = URL.createObjectURL(blob)
    } catch {
      resolve(0)
      return
    }

    const audio = new Audio()
    audio.preload = 'metadata'

    let timer: ReturnType<typeof setTimeout> | null = null

    const cleanup = () => {
      if (timer) clearTimeout(timer)
      audio.removeEventListener('loadedmetadata', onLoaded)
      audio.removeEventListener('error', onError)
      try {
        URL.revokeObjectURL(objectUrl)
      } catch {
        // Safe cleanup
      }
    }

    const onLoaded = () => {
      const dur = Math.round(audio.duration || 0)
      cleanup()
      resolve(dur > 0 && isFinite(dur) ? dur : 0)
    }

    const onError = () => {
      cleanup()
      resolve(0)
    }

    // 4s timeout safeguard
    timer = setTimeout(() => {
      cleanup()
      resolve(0)
    }, 4000)

    audio.addEventListener('loadedmetadata', onLoaded)
    audio.addEventListener('error', onError)
    audio.src = objectUrl
  })
}

