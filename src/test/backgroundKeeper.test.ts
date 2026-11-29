import { describe, it, expect, vi, afterEach } from 'vitest'
import { startKeepAlive, stopKeepAlive } from '../services/background/backgroundKeeper'

// Wake lock races (Phase 9 review): loading → playing calls start twice; a pause can land while a request is in flight.
function fakeWakeLock() {
  const granted: Array<{ released: boolean; release: ReturnType<typeof vi.fn> }> = []
  const pending: Array<() => void> = []
  const request = vi.fn(
    () =>
      new Promise((resolve) => {
        pending.push(() => {
          const lock = { released: false, release: vi.fn(async () => void (lock.released = true)) }
          granted.push(lock)
          resolve(lock)
        })
      })
  )
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  return { request, granted, grantAll: async () => (pending.splice(0).forEach((g) => g()), await Promise.resolve(), await Promise.resolve()) }
}

afterEach(() => {
  stopKeepAlive()
  delete (navigator as unknown as { wakeLock?: unknown }).wakeLock
})

describe('backgroundKeeper wake lock', () => {
  it('two quick starts request one lock only, and a pause releases it', async () => {
    const wl = fakeWakeLock()
    startKeepAlive()
    startKeepAlive()
    expect(wl.request).toHaveBeenCalledTimes(1)
    await wl.grantAll()
    stopKeepAlive()
    await Promise.resolve()
    expect(wl.granted[0]!.release).toHaveBeenCalled()
  })

  it('a lock granted after the pause is released at once (screen can sleep)', async () => {
    const wl = fakeWakeLock()
    startKeepAlive()
    stopKeepAlive() // user pauses while the request is in flight
    await wl.grantAll()
    expect(wl.granted[0]!.release).toHaveBeenCalled()
  })
})
