// Phase 8: 3D Studio — beat simulation, honest Live FFT, render loop pause, quality presets, 2D fallback.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import * as THREE from 'three'
import { simulateBands, tempoFor } from '../services/visualizer/beatSim'
import { AudioFeed, canUseLiveFft, connectLiveFft, liveFftRunning, __resetAudioFeed } from '../services/visualizer/audioFeed'
import { adapterRegistry, LocalAudioAdapter } from '../adapters'
import { QUALITY, pixelRatioFor, __resetWebGLCheck } from '../services/visualizer/quality'
import { createRenderLoop, MAX_STEP } from '../components/studio/renderLoop'
import { createVinylScene, RPM_33 } from '../components/studio/scenes/vinylScene'
import { createParticleWaveScene } from '../components/studio/scenes/particleWaveScene'
import { createCyberTunnelScene } from '../components/studio/scenes/cyberTunnelScene'
import { readThemeColors } from '../components/studio/scenes/types'
import { StudioView } from '../components/studio/StudioView'
import { usePlayerStore } from '../stores/playerStore'
import { useStudioStore } from '../stores/studioStore'
import type { Track } from '../types'

const yt: Track = { id: 'yt1', title: 'Song', artist: 'A', duration: 200, sourceType: 'youtube', youtubeVideoId: 'yt1', createdAt: 1 }
const local: Track = { id: 'l1', title: 'Mine', artist: 'Me', duration: 200, sourceType: 'local', localFile: new Blob(['x']), createdAt: 1 }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  __resetAudioFeed()
  __resetWebGLCheck()
  usePlayerStore.setState({ currentTrack: null, status: 'idle' })
  useStudioStore.setState({ scene: 'vinyl', quality: 'medium', force2d: false, liveFft: false })
})

function fakeAudioContext(state: 'running' | 'suspended') {
  const createMediaElementSource = vi.fn(() => ({ connect: vi.fn() }))
  const destination = { dest: true }
  const analyser = { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 128, connect: vi.fn(), getByteFrequencyData: (b: Uint8Array) => b.fill(200) }
  const listeners: Array<() => void> = []
  const made: Ctx[] = []
  class Ctx {
    state = state
    destination = destination
    resume = vi.fn(async () => {})
    createMediaElementSource = createMediaElementSource
    createAnalyser = () => analyser
    addEventListener = (_: string, f: () => void) => listeners.push(f)
    constructor() {
      made.push(this)
    }
  }
  vi.stubGlobal('AudioContext', Ctx)
  const fireStateChange = () => listeners.forEach((f) => f())
  return { createMediaElementSource, analyser, destination, made, fireStateChange }
}

describe('Beat Simulation', () => {
  it('tempo is stable per track and in 84-143 BPM', () => {
    expect(tempoFor('abc')).toBe(tempoFor('abc'))
    for (const s of ['a', 'b', 'song-42', 'x'.repeat(50)]) {
      expect(tempoFor(s)).toBeGreaterThanOrEqual(84)
      expect(tempoFor(s)).toBeLessThan(144)
    }
  })
  it('bands stay 0..1 and the kick lands on the beat', () => {
    const out = new Float32Array(64)
    const onBeat = simulateBands(0, 120, out)
    expect([...out].every((v) => v >= 0 && v <= 1)).toBe(true)
    const lowOn = out[0]!
    simulateBands(0.4, 120, out) // 80% through the beat
    expect(lowOn).toBeGreaterThan(out[0]! + 0.3)
    expect(onBeat).toBeGreaterThan(0)
  })
})

describe('honest mode (Live FFT only for local audio)', () => {
  it('chooses Live FFT only for local files or same-origin URLs', () => {
    const o = 'https://app.test'
    expect(canUseLiveFft(yt, o)).toBe(false)
    expect(canUseLiveFft(null, o)).toBe(false)
    expect(canUseLiveFft(local, o)).toBe(true)
    expect(canUseLiveFft({ ...local, localFile: undefined, sourceUrl: 'blob:https://app.test/1' }, o)).toBe(true)
    expect(canUseLiveFft({ ...local, localFile: undefined, sourceUrl: '/samples/a.mp3' }, o)).toBe(true)
    expect(canUseLiveFft({ ...local, localFile: undefined, sourceUrl: 'https://cdn.other.com/a.mp3' }, o)).toBe(false)
  })

  it('a running context wires the analyser and the feed reads real data', async () => {
    const { createMediaElementSource, analyser, destination } = fakeAudioContext('running')
    expect(await connectLiveFft()).toBe(true)
    expect(createMediaElementSource).toHaveBeenCalledTimes(2) // Phase 6b: both crossfade elements
    expect(analyser.connect).toHaveBeenCalledWith(destination) // the song stays audible through the graph
    const feed = new AudioFeed()
    feed.setTrack(local, true)
    expect(feed.mode).toBe('live')
    const out = new Float32Array(64)
    expect(feed.read(0.016, true, out)).toBeGreaterThan(0.9)
    feed.setTrack(yt, true) // YouTube never claims Live FFT, even with the analyser wired
    expect(feed.mode).toBe('sim')
  })

  it('a context that will not run never takes the song (no silent audio), feed stays on simulation', async () => {
    const { createMediaElementSource } = fakeAudioContext('suspended')
    expect(await connectLiveFft()).toBe(false)
    expect(createMediaElementSource).not.toHaveBeenCalled()
    const feed = new AudioFeed()
    feed.setTrack(local, false)
    expect(feed.mode).toBe('sim')
  })

  it('two connects at once share one attempt (one source per element, no false fallback)', async () => {
    const { createMediaElementSource } = fakeAudioContext('running')
    expect(await Promise.all([connectLiveFft(), connectLiveFft()])).toEqual([true, true])
    // Phase 6b: the local adapter has two elements (crossfade), each wired exactly once
    const els = (adapterRegistry.get('local') as LocalAudioAdapter).getMediaElements()
    expect(createMediaElementSource).toHaveBeenCalledTimes(2)
    expect(createMediaElementSource.mock.calls.map((c) => (c as unknown[])[0])).toEqual(els)
    expect(await connectLiveFft()).toBe(true)
    expect(createMediaElementSource).toHaveBeenCalledTimes(2)
  })

  it('a context the browser stopped: resume is asked while the song plays, and frames fall back to simulation', async () => {
    const { made, fireStateChange } = fakeAudioContext('running')
    await connectLiveFft()
    const el = (adapterRegistry.get('local') as LocalAudioAdapter).getMediaElement()
    Object.defineProperty(el, 'paused', { configurable: true, get: () => false })
    const ctx = made[0]!
    ctx.state = 'suspended'
    fireStateChange()
    expect(ctx.resume).toHaveBeenCalled()
    expect(liveFftRunning()).toBe(false)
    const feed = new AudioFeed()
    feed.setTrack(local, true)
    const out = new Float32Array(64)
    feed.read(0.016, false, out)
    expect(Math.max(...out)).toBe(0) // no frozen "live" data: simulation (paused) instead
    Object.defineProperty(el, 'paused', { configurable: true, get: () => true })
  })

  it('simulation settles to zero while paused', () => {
    const feed = new AudioFeed()
    const out = new Float32Array(64)
    feed.read(0.5, true, out)
    for (let i = 0; i < 80; i++) expect(feed.read(0.016, false, out)).toBe(0)
    expect(Math.max(...out)).toBeLessThan(0.01)
  })
})

describe('render loop', () => {
  function fakeDeps() {
    let cb: FrameRequestCallback | null = null
    const listeners: Array<() => void> = []
    const doc = { hidden: false, addEventListener: (_: string, f: () => void) => listeners.push(f), removeEventListener: vi.fn() }
    const deps = { raf: vi.fn((f: FrameRequestCallback) => ((cb = f), 1)), caf: vi.fn(() => (cb = null)), doc: doc as never }
    const tick = (t: number) => cb?.(t)
    const setHidden = (h: boolean) => ((doc.hidden = h), listeners.forEach((f) => f()))
    return { deps, tick, setHidden }
  }

  it('stops while the tab is hidden and resumes without a giant step', () => {
    const { deps, tick, setHidden } = fakeDeps()
    const steps: number[] = []
    const loop = createRenderLoop((dt) => steps.push(dt), undefined, deps)
    loop.start()
    tick(0)
    tick(16)
    expect(steps).toEqual([0, 0.016])
    setHidden(true)
    expect(loop.running).toBe(false)
    expect(deps.caf).toHaveBeenCalled()
    tick(5000) // nothing scheduled: no frame runs
    expect(steps.length).toBe(2)
    setHidden(false)
    expect(loop.running).toBe(true)
    tick(60_000)
    tick(60_500)
    expect(steps.slice(2)).toEqual([0, MAX_STEP])
    loop.stop()
    expect(loop.running).toBe(false)
  })

  it('reports frames per second', () => {
    const { deps, tick } = fakeDeps()
    const fps = vi.fn()
    createRenderLoop(() => {}, fps, deps).start()
    for (let i = 0; i <= 61; i++) tick(i * (1000 / 60))
    expect(fps).toHaveBeenCalledWith(60)
  })
})

describe('quality presets and scenes', () => {
  const ctx = (quality = QUALITY.medium) => ({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), quality, colors: readThemeColors() })

  it('presets scale particles, rings and resolution; resolution never exceeds the screen', () => {
    expect(QUALITY.low.particles).toBeLessThan(QUALITY.medium.particles)
    expect(QUALITY.medium.particles).toBeLessThan(QUALITY.high.particles)
    expect(QUALITY.low.rings).toBeLessThan(QUALITY.high.rings)
    expect(pixelRatioFor(QUALITY.high, 1)).toBe(1)
    expect(pixelRatioFor(QUALITY.high, 3)).toBe(2)
    expect(pixelRatioFor(QUALITY.low, 3)).toBe(0.6)
  })

  it('particle grid and tunnel build as many objects as the preset says', () => {
    for (const q of [QUALITY.low, QUALITY.high]) {
      const c = ctx(q)
      const viz = createParticleWaveScene(c)
      const pts = c.scene.getObjectByName('particle-grid') as THREE.Points
      expect(pts.geometry.getAttribute('position').count).toBe(q.particles)
      viz.dispose()
      expect(c.scene.children.length).toBe(0)
      const t = ctx(q)
      createCyberTunnelScene(t)
      let loops = 0
      t.scene.traverse((o) => void ((o as THREE.LineLoop).isLine && o.type === 'LineLoop' && loops++))
      expect(loops).toBe(q.rings)
    }
  })

  it('vinyl spins at 33 1/3 RPM while playing and stops when paused', () => {
    const c = ctx()
    const viz = createVinylScene(c)
    const disc = c.scene.children[0]!.children.find((o) => o.type === 'Group' && o.children.length > 5)!
    const bands = new Float32Array(64)
    for (let i = 0; i < 600; i++) viz.update(1 / 60, bands, 0, true) // 10 s to reach speed
    const before = disc.rotation.y
    for (let i = 0; i < 60; i++) viz.update(1 / 60, bands, 0, true)
    expect(Math.abs(disc.rotation.y - before) / (Math.PI * 2)).toBeCloseTo(RPM_33, 2)
    for (let i = 0; i < 600; i++) viz.update(1 / 60, bands, 0, false)
    const still = disc.rotation.y
    viz.update(1 / 60, bands, 0, false)
    expect(Math.abs(disc.rotation.y - still)).toBeLessThan(1e-4)
  })
})

describe('Studio page', () => {
  it('without WebGL: 2D fallback, Beat Simulation badge for YouTube, quality switch, light mode locked on', () => {
    __resetWebGLCheck(false)
    usePlayerStore.setState({ currentTrack: yt, status: 'playing' })
    render(<StudioView />)
    expect(screen.getByTestId('viz-fallback')).toBeInTheDocument()
    expect(screen.getByTestId('viz-mode-badge')).toHaveTextContent('Beat Simulation')
    fireEvent.click(screen.getByRole('radio', { name: 'High' }))
    expect(screen.getByTestId('viz-fallback')).toHaveAttribute('data-quality', 'high')
    const light = screen.getByRole('checkbox', { name: /Light mode/ })
    expect(light).toBeChecked()
    expect(light).toBeDisabled()
  })

  it('Live FFT is opt-in: off → Beat Simulation for a local file; on → Live FFT; YouTube → Beat Simulation again', async () => {
    __resetWebGLCheck(false)
    fakeAudioContext('running')
    usePlayerStore.setState({ currentTrack: local, status: 'playing' })
    render(<StudioView />)
    await act(async () => {})
    expect(screen.getByTestId('viz-mode-badge')).toHaveTextContent('Beat Simulation')
    fireEvent.click(screen.getByRole('checkbox', { name: /Live FFT/ }))
    await waitFor(() => expect(screen.getByTestId('viz-mode-badge')).toHaveTextContent('Live FFT'))
    act(() => usePlayerStore.setState({ currentTrack: yt }))
    await waitFor(() => expect(screen.getByTestId('viz-mode-badge')).toHaveTextContent('Beat Simulation'))
  })

  it('WebGL that fails to start falls back to 2D by itself', async () => {
    __resetWebGLCheck(true) // the check said yes, but jsdom has no real WebGL: the renderer throws
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<StudioView />)
    await act(async () => {})
    expect(screen.getByTestId('viz-fallback')).toBeInTheDocument()
    expect(screen.queryByTestId('viz-webgl')).toBeNull()
  })
})
