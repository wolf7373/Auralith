import type { ProviderInstance } from './types'
import { recordInstanceFailure, recordInstanceSuccess } from './instanceHealth'

/** Instances asked at once; the next wave starts only if this one has not produced a valid answer. */
export const WAVE_SIZE = 3
/** A wave that has not answered within this long gets the next wave started alongside it. */
export const WAVE_DELAY_MS = 2500

export interface WaveAttemptError {
  url: string
  message: string
}

/** Every instance was asked and none gave a valid answer. */
export class AllInstancesFailedError extends Error {
  readonly errors: WaveAttemptError[]
  constructor(errors: WaveAttemptError[]) {
    super(errors.length > 0 ? `All ${errors.length} instances failed` : 'No instances to try')
    this.name = 'AllInstancesFailedError'
    this.errors = errors
  }
}

export interface WaveOptions {
  waveSize?: number
  waveDelayMs?: number
  /** Aborting it cancels every in-flight attempt and rejects with an AbortError. */
  signal?: AbortSignal
  /** Record instance health from attempts that finished on their own (default true). Cancelled ones never count. */
  recordHealth?: boolean
}

export interface WaveWinner<T> {
  value: T
  instance: ProviderInstance
}

/**
 * Asks instances in staggered waves instead of all at once (each request is a proxy call in production).
 * `instances` are tried in the order given (callers pass them health-sorted): the first `waveSize` in parallel;
 * the next wave starts when `waveDelayMs` passes without a valid answer, or at once when every attempt started so
 * far has failed. The first valid answer wins: every other in-flight request is aborted and no further wave
 * starts. `attempt` must resolve only with a valid answer (throw on an empty one) and pass `signal` to fetch.
 */
export function raceInstancesInWaves<T>(
  instances: ProviderInstance[],
  attempt: (instance: ProviderInstance, signal: AbortSignal) => Promise<T>,
  options: WaveOptions = {}
): Promise<WaveWinner<T>> {
  const { waveSize = WAVE_SIZE, waveDelayMs = WAVE_DELAY_MS, signal, recordHealth = true } = options

  return new Promise<WaveWinner<T>>((resolve, reject) => {
    const controllers: AbortController[] = []
    const errors: WaveAttemptError[] = []
    let nextIndex = 0
    let pending = 0
    let settled = false
    let waveTimer: ReturnType<typeof setTimeout> | undefined

    const finish = (settle: () => void, winner?: AbortController) => {
      if (settled) return
      settled = true
      clearTimeout(waveTimer)
      signal?.removeEventListener('abort', onAbort)
      for (const c of controllers) if (c !== winner) c.abort()
      settle()
    }
    const onAbort = () => finish(() => reject(new DOMException('Aborted', 'AbortError')))

    const launchWave = () => {
      if (settled) return
      clearTimeout(waveTimer)
      const wave = instances.slice(nextIndex, nextIndex + waveSize)
      nextIndex += wave.length
      if (wave.length === 0) {
        if (pending === 0) finish(() => reject(new AllInstancesFailedError(errors)))
        return
      }
      for (const inst of wave) {
        const controller = new AbortController()
        controllers.push(controller)
        pending++
        const startedAt = Date.now()
        let run: Promise<T>
        try {
          run = attempt(inst, controller.signal)
        } catch (err) {
          run = Promise.reject(err)
        }
        run.then(
          (value) => {
            pending--
            if (settled) return
            if (recordHealth) recordInstanceSuccess(inst.url, Date.now() - startedAt)
            finish(() => resolve({ value, instance: inst }), controller)
          },
          (err: unknown) => {
            pending--
            if (settled) return // cancelled by us: not the instance's fault
            if (recordHealth) recordInstanceFailure(inst.url)
            errors.push({ url: inst.url, message: err instanceof Error ? err.message : String(err) })
            if (pending === 0) launchWave() // whole wave failed: do not wait for the timer
          }
        )
      }
      if (nextIndex < instances.length) waveTimer = setTimeout(launchWave, waveDelayMs)
    }

    if (signal?.aborted) {
      onAbort()
      return
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    launchWave()
  })
}
