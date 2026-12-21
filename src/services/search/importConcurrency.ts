const MAX_CONCURRENT_IMPORT_REQUESTS = 4

let activeCount = 0
const waitQueue: Array<() => void> = []

function releaseSlot() {
  activeCount = Math.max(0, activeCount - 1)
  const next = waitQueue.shift()
  if (next) next()
}

function acquireSlot(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  if (activeCount < MAX_CONCURRENT_IMPORT_REQUESTS) {
    activeCount++
    return Promise.resolve()
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      const idx = waitQueue.indexOf(grant)
      if (idx >= 0) waitQueue.splice(idx, 1)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const grant = () => {
      signal?.removeEventListener('abort', onAbort)
      if (signal?.aborted) {
        releaseSlot()
        reject(new DOMException('Aborted', 'AbortError'))
        return
      }
      activeCount++
      resolve()
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    waitQueue.push(grant)
  })
}

/** Shares a max-4 concurrency pool across playlist page fetches and lazy thumbnail requests. */
export async function runWithImportLimit<T>(
  task: (signal?: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  await acquireSlot(signal)
  try {
    return await task(signal)
  } finally {
    releaseSlot()
  }
}

export const IMPORT_MAX_CONCURRENCY = MAX_CONCURRENT_IMPORT_REQUESTS
