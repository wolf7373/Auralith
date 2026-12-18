import { LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three'
import { auraFragment, compositeFragment, fullscreenVertex } from './auraShader'
import { createSpecks } from './specks'
import { createMonolith } from './monolith'
import { pokeStage, stage } from './stageState'
import { createFrameBudget, isLiteDevice } from './frameBudget'

const FRAME_MS = 1000 / 30
const SLEEP_AFTER_MS = 10_000
const CAMERA_Z = 10
const FOV = 30

export interface StageOptions {
  tier: 'medium' | 'high'
  onLost: () => void
}

/** Starts the one WebGL canvas behind the app. Returns a stop function that frees everything. */
export function startStage(host: HTMLElement, { tier, onLost }: StageOptions): () => void {
  const lite = tier === 'medium' && isLiteDevice()
  const renderer = new WebGLRenderer({ antialias: tier === 'high', alpha: false, powerPreference: 'low-power' })
  const budget = createFrameBudget(Math.min(window.devicePixelRatio || 1, tier === 'high' ? 1.5 : lite ? 1 : 1.25))
  renderer.setPixelRatio(budget.ratio)
  renderer.autoClear = false
  host.appendChild(renderer.domElement)
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'

  const auraRT = new WebGLRenderTarget(2, 2, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
  const quad = new PlaneGeometry(2, 2)
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const u = (v: unknown) => ({ value: v })
  const auraMat = new ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader: auraFragment,
    depthTest: false,
    uniforms: {
      uTime: u(0), uAspect: u(1), uA1: u(new Vector3()), uA2: u(new Vector3()), uA3: u(new Vector3()),
      uFocus: u(new Vector2()), uSpread: u(1), uDim: u(0), uVivid: u(1), uWave: u(0), uWaveOrigin: u(new Vector2(0.5, 0.35)), uPointer: u(new Vector2()),
    },
  })
  const auraScene = new Scene().add(new Mesh(quad, auraMat))
  const compositeMat = new ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader: compositeFragment,
    depthTest: false,
    depthWrite: false,
    uniforms: { uAura: u(auraRT.texture), uTime: u(0), uBase: u(new Vector3(0.02, 0.02, 0.027)) },
  })
  const bg = new Mesh(quad, compositeMat)
  bg.frustumCulled = false
  bg.renderOrder = 0
  const specks = createSpecks(tier === 'high' ? 700 : lite ? 240 : 360)
  const monolith = createMonolith(auraRT.texture)
  const scene = new Scene().add(bg, specks.points, monolith.group)
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50)
  camera.position.z = CAMERA_Z

  let w = 0
  let h = 0
  const resize = () => {
    pokeStage()
    w = host.clientWidth || window.innerWidth
    h = host.clientHeight || window.innerHeight
    renderer.setSize(w, h, false)
    auraRT.setSize(Math.max(2, Math.round(w / 3)), Math.max(2, Math.round(h / 3)))
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  const pointer = { x: 0, y: 0 }
  const onPointer = (e: PointerEvent) => {
    stage.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    stage.pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    pokeStage()
  }
  window.addEventListener('pointermove', onPointer, { passive: true })
  // The slab follows its slot: a scroll in the Now Playing sheet (or any scroll) wakes the loop so it keeps up.
  const onScroll = () => stage.monolith.show > 0 && pokeStage()
  window.addEventListener('scroll', onScroll, { capture: true, passive: true })

  let raf = 0
  let last = 0
  let running = false
  const start = performance.now()
  const frame = (now: number) => {
    raf = 0
    const awake = !document.hidden && (stage.playing || now - stage.lastPoke < SLEEP_AFTER_MS)
    if (!awake) return void (running = false)
    raf = requestAnimationFrame(frame)
    if (now - last < FRAME_MS) return
    last = now
    const lower = budget.tick(now) // the phone can't keep up: draw fewer pixels
    if (lower) {
      renderer.setPixelRatio(lower)
      resize()
    }
    const t = (now - start) / 1000
    pointer.x += (stage.pointer.x - pointer.x) * 0.06
    pointer.y += (stage.pointer.y - pointer.y) * 0.06

    const worldPerPx = (2 * CAMERA_Z * Math.tan((FOV * Math.PI) / 360)) / h
    const slab = monolith.update(t, worldPerPx, w, h)
    const m = stage.mood
    const show = stage.monolith.show
    const focusX = slab ? m.focusX + (slab.x - m.focusX) * show : m.focusX
    const focusY = slab ? m.focusY + (slab.y - m.focusY) * show : m.focusY

    const a = auraMat.uniforms
    a.uTime!.value = t * (0.4 + 0.6 * stage.breath)
    a.uAspect!.value = w / h
    stage.aura.forEach((c, i) => (a[`uA${i + 1}`]!.value as Vector3).set(c.r, c.g, c.b))
    ;(a.uFocus!.value as Vector2).set(focusX, focusY)
    a.uSpread!.value = m.spread
    a.uDim!.value = m.dim
    a.uVivid!.value = stage.vivid
    a.uWave!.value = stage.wave
    ;(a.uWaveOrigin!.value as Vector2).set(focusX, focusY)
    ;(a.uPointer!.value as Vector2).set(pointer.x, -pointer.y)

    const s = specks.material.uniforms
    s.uTime!.value = t
    s.uAspect!.value = w / h
    s.uSwirl!.value = m.swirl
    s.uPull!.value = stage.pull
    s.uBreath!.value = stage.breath
    s.uDim!.value = m.dim
    s.uPixel!.value = renderer.getPixelRatio()
    ;(s.uFocus!.value as Vector2).set(focusX, focusY)
    ;(s.uPointer!.value as Vector2).set(pointer.x, -pointer.y)
    for (let i = 1; i <= 3; i++) (s[`uA${i}`]!.value as Vector3).copy(a[`uA${i}`]!.value as Vector3)
    compositeMat.uniforms.uTime!.value = t

    renderer.setRenderTarget(auraRT)
    renderer.render(auraScene, flat)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(scene, camera)
  }
  const resume = () => {
    if (running) return
    running = true
    raf = requestAnimationFrame(frame)
  }
  stage.wake = resume
  const onVisible = () => !document.hidden && resume()
  document.addEventListener('visibilitychange', onVisible)
  const onLostCtx = (e: Event) => {
    e.preventDefault()
    onLost()
  }
  renderer.domElement.addEventListener('webglcontextlost', onLostCtx)
  stage.lastPoke = performance.now()
  resume()

  return () => {
    cancelAnimationFrame(raf)
    stage.wake = null
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', onPointer)
    window.removeEventListener('scroll', onScroll, { capture: true })
    document.removeEventListener('visibilitychange', onVisible)
    renderer.domElement.removeEventListener('webglcontextlost', onLostCtx)
    specks.dispose()
    monolith.dispose()
    quad.dispose()
    auraMat.dispose()
    compositeMat.dispose()
    auraRT.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
}
