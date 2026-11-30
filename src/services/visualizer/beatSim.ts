/**
 * Beat Simulation (Phase 8, SPEC D2 / Known Limit 1): YouTube streams give no audio data, so the visualizer moves to
 * a made-up beat instead. It is NOT the song's spectrum, and the Studio badge says so ("Beat Simulation").
 */

/** Stable tempo per track (84-143 BPM) so one song always pulses the same way. */
export function tempoFor(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return 84 + ((h >>> 0) % 60)
}

/**
 * Fills `out` (0..1 per band, low → high) for simulated time `t` seconds. Returns the overall energy (0..1).
 * Kick on every beat in the lows, hi-hat on eighth notes in the highs, slow drifting mids.
 */
export function simulateBands(t: number, bpm: number, out: Float32Array): number {
  const beat = (t * bpm) / 60
  const kick = Math.exp(-(beat % 1) * 5)
  const hat = Math.exp(-((beat * 2) % 1) * 9)
  const bar = Math.floor(beat / 4)
  const n = out.length
  let sum = 0
  for (let i = 0; i < n; i++) {
    const x = i / Math.max(1, n - 1)
    const low = Math.max(0, 1 - x * 3) * (0.35 + 0.65 * kick)
    const mid = Math.exp(-((x - 0.45) ** 2) / 0.04) * (0.35 + 0.25 * Math.sin(t * 1.3 + i * 0.7 + bar))
    const high = Math.max(0, x - 0.6) * 1.6 * (0.2 + 0.8 * hat)
    const ripple = 0.08 * Math.sin(t * 7 + i * 1.9)
    const v = Math.min(1, Math.max(0, low + mid + high + ripple))
    out[i] = v
    sum += v
  }
  return Math.min(1, (sum / n) * 1.6)
}
