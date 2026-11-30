/**
 * Audio data for the 3D Studio (Phase 8). Two honest modes (SPEC D2, REG-10):
 *  - 'live': the local audio element runs through a Web Audio AnalyserNode → real FFT of the song.
 *  - 'sim':  YouTube (no audio access from the iframe) or Live FFT unavailable → Beat Simulation.
 * The analyser is wired only when the Studio is open and the AudioContext is already running, so the song can never
 * be routed into a suspended (silent) context. Once wired, the element stays wired (the browser allows one source).
 * Phase 6b: the local adapter has two elements (crossfade ping-pong); both are wired, so the spectrum follows the song.
 */
import { adapterRegistry, LocalAudioAdapter } from '../../adapters'
import type { Track } from '../../types'
import { simulateBands, tempoFor } from './beatSim'

export type VizMode = 'live' | 'sim'
export const BANDS = 64

/** Live FFT only for the user's own audio served from this origin (blob: from the vault, or same-origin URLs). */
export function canUseLiveFft(track: Track | null, origin = typeof location !== 'undefined' ? location.origin : ''): boolean {
  if (!track || track.sourceType !== 'local') return false
  if (track.localFile) return true
  const url = track.sourceUrl ?? ''
  if (url.startsWith('blob:')) return true
  try {
    return new URL(url, origin).origin === origin // a cross-origin file without CORS would play silent through the graph
  } catch {
    return false
  }
}

let ctx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let wired: HTMLMediaElement[] | null = null
let fftBuf: Uint8Array<ArrayBuffer> | null = null
let connecting: Promise<boolean> | null = null

/** True while real FFT data can be read (wired and the context is running). */
export const liveFftRunning = () => !!(analyser && wired && ctx?.state === 'running')

/** Connects the local element to an analyser (once; concurrent calls share one attempt). False → stay on simulation. */
export function connectLiveFft(): Promise<boolean> {
  if (analyser && wired) return Promise.resolve(ctx?.state === 'running')
  connecting ??= wire().finally(() => {
    connecting = null
  })
  return connecting
}

async function wire(): Promise<boolean> {
  const Ctor = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined
  const adapter = adapterRegistry.get('local')
  if (!Ctor || !(adapter instanceof LocalAudioAdapter)) return false
  try {
    ctx ??= new Ctor()
    if (ctx.state !== 'running') await ctx.resume()
    if (ctx.state !== 'running') return false // never route the song into a context that is not playing
    const els = adapter.getMediaElements()
    const node = ctx.createAnalyser()
    node.fftSize = 256
    node.smoothingTimeConstant = 0.78
    node.connect(ctx.destination) // first: an element wired before a later failure must still be heard
    for (const el of els) ctx.createMediaElementSource(el).connect(node)
    analyser = node
    wired = els
    fftBuf = new Uint8Array(new ArrayBuffer(node.frequencyBinCount))
    const keepRunning = () => {
      if (ctx && ctx.state !== 'running' && els.some((el) => !el.paused)) void ctx.resume().catch((err) => console.warn('[studio] AudioContext resume refused:', err))
    }
    ctx.addEventListener('statechange', keepRunning)
    for (const el of els) el.addEventListener('play', keepRunning)
    return true
  } catch (err) {
    console.warn('[studio] Live FFT unavailable, using Beat Simulation:', err)
    return false
  }
}

/** Reads one frame of band levels (0..1) into `out`; returns overall energy. */
export class AudioFeed {
  mode: VizMode = 'sim'
  private simTime = 0
  private bpm = 120

  setTrack(track: Track | null, live: boolean): void {
    this.mode = live && canUseLiveFft(track) && !!analyser ? 'live' : 'sim'
    this.bpm = tempoFor(track?.id ?? 'idle')
  }

  read(dt: number, playing: boolean, out: Float32Array): number {
    if (this.mode === 'live' && analyser && fftBuf && liveFftRunning()) {
      analyser.getByteFrequencyData(fftBuf)
      const usable = Math.floor(fftBuf.length * 0.75) // the top quarter is mostly empty for music
      let sum = 0
      for (let i = 0; i < out.length; i++) {
        const v = (fftBuf[Math.floor((i / out.length) * usable)] ?? 0) / 255
        out[i] = v
        sum += v
      }
      return Math.min(1, (sum / out.length) * 1.6)
    }
    if (!playing) {
      for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) * 0.9 // settle down when paused
      return 0
    }
    this.simTime += dt
    return simulateBands(this.simTime, this.bpm, out)
  }
}

/** Tests only. */
export function __resetAudioFeed(): void {
  ctx = null
  analyser = null
  wired = null
  fftBuf = null
  connecting = null
}
