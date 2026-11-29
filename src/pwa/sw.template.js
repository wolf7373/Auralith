/* Auralith service worker: hand-written (no Workbox). The production build (vite.config.ts, auralithServiceWorker)
 * replaces SW_VERSION with a hash of the build and PRECACHE_URLS with the app shell + hashed assets, and emits
 * dist/sw.js. Not registered in dev.
 *
 * Caches ONLY the app shell (index.html, manifest, icons) and the hashed /assets/* files. Never cached, never
 * touched (the browser fetches them itself): /api/*, YouTube, i.ytimg, LRCLIB, fonts: anything cross-origin.
 * Navigation is network-first; offline (or no answer in NAV_TIMEOUT_MS) it falls back to the cached shell.
 * A new version waits until the page asks it to take over (SKIP_WAITING from the "Naya version aaya" toast).
 */
const SW_VERSION = 'dev'
const PRECACHE_URLS = /*__PRECACHE_URLS__*/ []
const CACHE_PREFIX = 'auralith-shell-'
const CACHE_NAME = CACHE_PREFIX + SW_VERSION
const SHELL_URL = '/index.html'
const NAV_TIMEOUT_MS = 4000

/** 'network' = not handled here (no respondWith), 'navigate' = network-first with shell fallback, 'cache-first'. */
function routeRequest(request, origin) {
  if (request.method !== 'GET') return 'network'
  const url = new URL(request.url)
  if (url.origin !== origin) return 'network'
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return 'network'
  if (request.mode === 'navigate') return 'navigate'
  if (url.pathname.startsWith('/assets/') || PRECACHE_URLS.includes(url.pathname)) return 'cache-first'
  return 'network'
}

function offlineShellResponse() {
  const html =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Auralith</title><body style="background:#0B0A12;color:#eee;font-family:sans-serif;padding:24px">' +
    '<p>Offline: Auralith abhi load nahi ho paya. Internet aane par reload karo.</p></body>'
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

async function networkFirstNavigation(request) {
  let timer
  try {
    return await Promise.race([
      fetch(request),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('navigation timeout')), NAV_TIMEOUT_MS)
      }),
    ])
  } catch {
    const cache = await caches.open(CACHE_NAME)
    return (await cache.match(SHELL_URL)) || offlineShellResponse()
  } finally {
    clearTimeout(timer)
  }
}

/** Looks in every cache: a tab still running the previous version finds its old hashed chunks in the kept old cache. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const hit = await caches.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok && new URL(request.url).pathname.startsWith('/assets/')) await cache.put(request, response.clone())
  return response
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' }))))
  )
})

/**
 * Keeps the newest previous version's cache too: other open tabs (not reloaded by the toast) still run the old
 * build, and its lazy chunks are no longer on the server after a deploy. Anything older is deleted.
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        const older = keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) // creation order
        return Promise.all(older.slice(0, -1).map((k) => caches.delete(k)))
      })
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const route = routeRequest(event.request, self.location.origin)
  if (route === 'navigate') event.respondWith(networkFirstNavigation(event.request))
  else if (route === 'cache-first') event.respondWith(cacheFirst(event.request))
})
