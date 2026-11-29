/**
 * Background keep-alive (user decision 2026-11-29, overrides the earlier Phase 9 "no keep-alive" rule):
 * - a looping, near-silent <audio> anchor while music plays, so the OS sees an active audio session;
 * - a screen wake lock while playing and visible (released by the browser when hidden, re-taken on return).
 * Device tests showed Chrome mobile still pauses the YouTube iframe on lock; this does not change that by itself.
 */

/** 1 second of 16-bit mono silence at 8 kHz as a WAV blob (built at runtime, no asset file). */
function silentWavUrl(): string {
  const rate = 8000
  const samples = rate
  const buf = new ArrayBuffer(44 + samples * 2)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, samples * 2, true)
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
}

interface WakeLockSentinelLike {
  released: boolean
  release: () => Promise<void>
}

let anchor: HTMLAudioElement | null = null
let wakeLock: WakeLockSentinelLike | null = null
let wantLock = false // false after stopKeepAlive(): a lock granted later is released at once
let requesting = false // one request in flight at a time (loading → playing fires start twice)

export function startKeepAlive(): void {
  wantLock = true
  void acquireWakeLock()
  if (typeof Audio === 'undefined' || typeof URL.createObjectURL !== 'function') return
  try {
    if (!anchor) {
      anchor = new Audio(silentWavUrl())
      anchor.loop = true
      anchor.volume = 0.001
      anchor.setAttribute('data-keepalive', 'true')
    }
    if (anchor.paused) Promise.resolve(anchor.play()).catch(() => {})
  } catch {
    // media not supported here (tests, old browsers)
  }
}

export function stopKeepAlive(): void {
  wantLock = false
  if (anchor && !anchor.paused) anchor.pause()
  void releaseWakeLock()
}

export function isKeepAliveRunning(): boolean {
  return !!anchor && !anchor.paused
}

async function acquireWakeLock(): Promise<void> {
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }
  if (!nav.wakeLock || document.hidden || requesting || (wakeLock && !wakeLock.released)) return
  requesting = true
  try {
    const lock = await nav.wakeLock.request('screen')
    if (wantLock) wakeLock = lock
    else await lock.release().catch(() => {}) // stopped while the request was in flight
  } catch {
    // denied (battery saver, not visible): ignore
  } finally {
    requesting = false
  }
}

async function releaseWakeLock(): Promise<void> {
  const lock = wakeLock
  wakeLock = null
  if (lock && !lock.released) await lock.release().catch(() => {})
}
