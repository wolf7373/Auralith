import type { Track } from '../../types'
import { prefetchOfficialVideo } from './videoResolver'

let queue: Track[] = []
let isRunning = false
let currentAbortController: AbortController | null = null

export function cancelPrefetch(): void {
  queue = []
  if (currentAbortController) {
    currentAbortController.abort()
    currentAbortController = null
  }
  isRunning = false
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        resolve()
      }, { once: true })
    }
  })
}

async function processNext(): Promise<void> {
  if (isRunning || queue.length === 0) return
  isRunning = true

  const controller = new AbortController()
  currentAbortController = controller

  try {
    while (queue.length > 0 && !controller.signal.aborted) {
      const track = queue.shift()
      if (!track) break

      try {
        if (track.sourceType === 'youtube' && !track.youtubeVideoId) {
          // Pending track prefetch
          const { executeSearch } = await import('../search')
          const query = `${track.title} ${track.artist}`.trim()
          await executeSearch(query)
        } else if (track.sourceType === 'youtube') {
          // Official video prefetch
          prefetchOfficialVideo(track)
        }
      } catch {
        // Prefetch failure ignored silently
      }

      if (controller.signal.aborted || queue.length === 0) break

      // Strict 1.5s gap between requests
      await sleep(1500, controller.signal)
    }
  } finally {
    isRunning = false
    if (currentAbortController === controller) {
      currentAbortController = null
    }
  }
}

export function queuePrefetch(tracks: Track[]): void {
  cancelPrefetch()
  queue = [...tracks]
  void processNext()
}
