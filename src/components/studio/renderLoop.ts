/**
 * requestAnimationFrame loop for the Studio (SPEC D3): it stops completely while the tab is hidden (no GPU/CPU use)
 * and resumes on return without a giant first step. Also counts frames per second for the on-screen FPS figure.
 */
export interface RenderLoop {
  start(): void
  stop(): void
  readonly running: boolean
}

export interface LoopDeps {
  raf: (cb: FrameRequestCallback) => number
  caf: (id: number) => void
  doc: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>
}

const browserDeps = (): LoopDeps => ({
  raf: (cb) => requestAnimationFrame(cb),
  caf: (id) => cancelAnimationFrame(id),
  doc: document,
})

export const MAX_STEP = 0.1

export function createRenderLoop(step: (dt: number) => void, onFps?: (fps: number) => void, deps: LoopDeps = browserDeps()): RenderLoop {
  let id: number | null = null
  let last = -1
  let wanted = false
  let frames = 0
  let fpsFrom = -1

  const frame = (now: number) => {
    id = deps.raf(frame)
    const dt = last < 0 ? 0 : Math.min(MAX_STEP, (now - last) / 1000)
    last = now
    step(dt)
    if (fpsFrom < 0) fpsFrom = now // frames are counted after this first one
    else frames++
    if (now - fpsFrom >= 1000) {
      onFps?.(Math.round((frames * 1000) / (now - fpsFrom)))
      frames = 0
      fpsFrom = now
    }
  }
  const run = () => {
    if (id !== null || deps.doc.hidden) return
    last = -1
    frames = 0
    fpsFrom = -1
    id = deps.raf(frame)
  }
  const halt = () => {
    if (id !== null) deps.caf(id)
    id = null
  }
  const onVisibility = () => (deps.doc.hidden ? halt() : wanted && run())

  return {
    start() {
      if (wanted) return
      wanted = true
      deps.doc.addEventListener('visibilitychange', onVisibility)
      run()
    },
    stop() {
      wanted = false
      deps.doc.removeEventListener('visibilitychange', onVisibility)
      halt()
    },
    get running() {
      return id !== null
    },
  }
}
