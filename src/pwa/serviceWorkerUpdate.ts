/**
 * Service worker registration (production build only) and the "new version waiting" state behind the
 * "Naya version aaya · Reload" toast. The worker itself is src/pwa/sw.template.js, emitted as /sw.js by the build.
 */
type Listener = (updateReady: boolean) => void

const listeners = new Set<Listener>()
let waitingWorker: ServiceWorker | null = null
let reloadRequested = false

function setWaiting(worker: ServiceWorker | null): void {
  waitingWorker = worker
  listeners.forEach((fn) => fn(worker !== null))
}

export function isUpdateReady(): boolean {
  return waitingWorker !== null
}

export function subscribeUpdateReady(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Only a worker waiting behind an active one is an update (the very first install activates on its own). */
export function watchRegistration(reg: ServiceWorkerRegistration, sw: ServiceWorkerContainer): void {
  const track = (installing: ServiceWorker | null) => {
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && sw.controller) setWaiting(installing)
      if (installing.state === 'redundant' && waitingWorker === installing) setWaiting(null)
    })
  }
  if (reg.waiting && sw.controller) setWaiting(reg.waiting)
  track(reg.installing) // already installing when register() resolved: updatefound has fired before we listened
  reg.addEventListener('updatefound', () => track(reg.installing))
  // This tab asked for the update: the new worker now controls it, load the new version.
  sw.addEventListener('controllerchange', () => {
    if (reloadRequested) window.location.reload()
  })
}

/** Toast click: let the waiting worker take over, then reload. Reloads anyway if it never takes over (no lockup). */
export function applyUpdate(): void {
  reloadRequested = true
  const worker = waitingWorker
  setWaiting(null)
  if (!worker || worker.state === 'redundant') {
    window.location.reload()
    return
  }
  worker.postMessage({ type: 'SKIP_WAITING' })
  setTimeout(() => window.location.reload(), 3000)
}

export function registerServiceWorker(isProd: boolean = import.meta.env.PROD): void {
  if (!isProd || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  const register = () => {
    sw.register('/sw.js', { scope: '/' })
      .then((reg) => {
        watchRegistration(reg, sw)
        // An installed PWA can stay open for days: look for a new deploy whenever it comes back to the screen.
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) reg.update().catch(() => {})
        })
      })
      .catch(() => {})
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
