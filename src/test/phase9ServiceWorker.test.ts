import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Phase 9: the hand-written service worker (src/pwa/sw.template.js), run as-is against a fake worker scope.
// Which requests it answers (cache-first / network-first) and which it never touches (the browser fetches them).
const ORIGIN = 'https://auralith.example'
const PRECACHE = ['/index.html', '/assets/main-abc123.js', '/assets/main-abc123.css', '/manifest.webmanifest', '/icons/icon-192.png']

class FakeResponse {
  constructor(readonly body: string, readonly init: { status?: number; headers?: Record<string, string> } = {}) {}
  get ok() {
    return (this.init.status ?? 200) < 400
  }
  get status() {
    return this.init.status ?? 200
  }
  clone() {
    return this
  }
}
class FakeRequest {
  readonly method = 'GET'
  readonly mode = 'cors'
  constructor(readonly url: string, readonly init?: unknown) {}
}

type Handler = (event: unknown) => void
const keyOf = (req: string | { url: string }) => new URL(typeof req === 'string' ? req : req.url, ORIGIN).pathname

function loadWorker(version = 'v2') {
  const handlers: Record<string, Handler> = {}
  const store = new Map<string, Map<string, FakeResponse>>()
  const open = (name: string) => {
    if (!store.has(name)) store.set(name, new Map())
    const c = store.get(name)!
    return {
      match: async (req: string | { url: string }) => c.get(keyOf(req)),
      put: async (req: { url: string }, res: FakeResponse) => void c.set(keyOf(req), res),
      addAll: async (reqs: Array<{ url: string }>) => reqs.forEach((r) => c.set(keyOf(r), new FakeResponse(`cached ${r.url}`))),
    }
  }
  const caches = {
    open: vi.fn(async (name: string) => open(name)),
    keys: async () => [...store.keys()],
    match: async (req: string | { url: string }) => {
      for (const c of store.values()) if (c.has(keyOf(req))) return c.get(keyOf(req))
      return undefined
    },
    delete: vi.fn(async (name: string) => store.delete(name)),
  }
  const fetchMock = vi.fn(async (req: { url: string }) => new FakeResponse(`network ${req.url}`))
  const self = {
    location: { origin: ORIGIN },
    clients: { claim: vi.fn(async () => {}) },
    skipWaiting: vi.fn(),
    addEventListener: (type: string, fn: Handler) => void (handlers[type] = fn),
  }
  const source = readFileSync(resolve(__dirname, '../pwa/sw.template.js'), 'utf8')
    .replace("const SW_VERSION = 'dev'", `const SW_VERSION = '${version}'`)
    .replace('/*__PRECACHE_URLS__*/ []', JSON.stringify(PRECACHE))
  new Function('self', 'caches', 'fetch', 'Request', 'Response', source)(self, caches, fetchMock, FakeRequest, FakeResponse)
  return { handlers, store, caches, fetchMock, self }
}

/** Dispatches a fetch event; returns the promise given to respondWith, or null when the worker left it alone. */
function dispatchFetch(w: ReturnType<typeof loadWorker>, url: string, init: { method?: string; mode?: string } = {}) {
  let responded: Promise<FakeResponse> | null = null
  const request = { url: new URL(url, ORIGIN).href, method: init.method ?? 'GET', mode: init.mode ?? 'cors' }
  w.handlers.fetch!({ request, respondWith: (p: Promise<FakeResponse>) => void (responded = p) })
  return responded as Promise<FakeResponse> | null
}

const waitUntil = async (w: ReturnType<typeof loadWorker>, type: string, data?: unknown) => {
  let pending: Promise<unknown> = Promise.resolve()
  w.handlers[type]!({ data, waitUntil: (p: Promise<unknown>) => void (pending = p) })
  await pending
}

describe('Phase 9 service worker: fetch routing', () => {
  let w: ReturnType<typeof loadWorker>
  beforeEach(async () => {
    w = loadWorker()
    await waitUntil(w, 'install')
    w.fetchMock.mockClear()
  })

  it('never answers /api/*, YouTube, i.ytimg, LRCLIB, fonts, non-GET or /sw.js: the browser fetches them itself', () => {
    for (const url of [
      '/api/proxy?target=https%3A%2F%2Flrclib.net%2Fapi%2Fget',
      '/api/search-proxy?target=https%3A%2F%2Fyewtu.be%2Fapi%2Fv1%2Fsearch',
      '/api/yt-search?q=ruaan',
      'https://www.youtube.com/iframe_api',
      'https://www.youtube.com/embed/pZNYseeuV3g',
      'https://i.ytimg.com/vi/pZNYseeuV3g/hqdefault.jpg',
      'https://lrclib.net/api/get?track_name=Ruaan',
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans',
      '/sw.js',
      '/some-unknown-file.txt',
    ]) {
      expect(dispatchFetch(w, url), url).toBeNull()
    }
    expect(dispatchFetch(w, '/assets/main-abc123.js', { method: 'POST' })).toBeNull()
    expect(w.fetchMock).not.toHaveBeenCalled()
  })

  it('hashed assets and shell files: cache-first (no network when cached); a new hashed asset is fetched and cached', async () => {
    expect(await dispatchFetch(w, '/assets/main-abc123.js')).toMatchObject({ body: expect.stringContaining('cached') })
    expect(await dispatchFetch(w, '/icons/icon-192.png')).toMatchObject({ body: expect.stringContaining('cached') })
    expect(w.fetchMock).not.toHaveBeenCalled()

    expect(await dispatchFetch(w, '/assets/LyricsView-new999.js')).toMatchObject({ body: expect.stringContaining('network') })
    expect(w.store.get('auralith-shell-v2')?.has('/assets/LyricsView-new999.js')).toBe(true)
  })

  it('navigation: network first; offline falls back to the cached app shell, never a blank page', async () => {
    expect(await dispatchFetch(w, '/', { mode: 'navigate' })).toMatchObject({ body: `network ${ORIGIN}/` })

    w.fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await dispatchFetch(w, '/#/search?q=ruaan', { mode: 'navigate' })).toMatchObject({ body: expect.stringContaining('/index.html') })

    w.store.clear() // nothing cached at all: a small offline page, not a browser error
    w.fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const res = await dispatchFetch(w, '/', { mode: 'navigate' })
    expect(res).toMatchObject({ status: 503, body: expect.stringContaining('Offline') })
  })

  it('a hanging network on navigation gives the cached shell after 4s instead of a stuck page', async () => {
    vi.useFakeTimers()
    w.fetchMock.mockImplementationOnce(() => new Promise(() => {}))
    const res = dispatchFetch(w, '/', { mode: 'navigate' })!
    await vi.advanceTimersByTimeAsync(4000)
    await expect(res).resolves.toMatchObject({ body: expect.stringContaining('/index.html') })
    vi.useRealTimers()
  })
})

describe('Phase 9 service worker: install, activate, update', () => {
  it('install precaches exactly the stamped list in a versioned cache, bypassing the HTTP cache', async () => {
    const w = loadWorker('abc123def456')
    await waitUntil(w, 'install')
    expect([...w.store.keys()]).toEqual(['auralith-shell-abc123def456'])
    expect([...w.store.get('auralith-shell-abc123def456')!.keys()]).toEqual(PRECACHE)
  })

  it('activate keeps the current and the newest previous auralith cache, deletes older ones, then claims the pages', async () => {
    const w = loadWorker('v3')
    for (const name of ['auralith-shell-v1', 'some-other-cache', 'auralith-shell-v2', 'auralith-shell-v3']) await w.caches.open(name)
    await waitUntil(w, 'activate')
    expect([...w.store.keys()].sort()).toEqual(['auralith-shell-v2', 'auralith-shell-v3', 'some-other-cache'])
    expect(w.self.clients.claim).toHaveBeenCalled()
  })

  it('a tab still on the old build gets its old lazy chunk from the kept old cache (gone from the server)', async () => {
    const w = loadWorker('v3')
    const old = await w.caches.open('auralith-shell-v2')
    await old.put({ url: `${ORIGIN}/assets/NowPlayingDrawer-old111.js` }, new FakeResponse('old chunk'))
    await waitUntil(w, 'install')
    await waitUntil(w, 'activate')
    w.fetchMock.mockClear()
    expect(await dispatchFetch(w, '/assets/NowPlayingDrawer-old111.js')).toMatchObject({ body: 'old chunk' })
    expect(w.fetchMock).not.toHaveBeenCalled()
  })

  it('waits for the page: skipWaiting only on the SKIP_WAITING message (the toast click), never on install', async () => {
    const w = loadWorker()
    await waitUntil(w, 'install')
    expect(w.self.skipWaiting).not.toHaveBeenCalled()
    w.handlers.message!({ data: { type: 'something-else' } })
    expect(w.self.skipWaiting).not.toHaveBeenCalled()
    w.handlers.message!({ data: { type: 'SKIP_WAITING' } })
    expect(w.self.skipWaiting).toHaveBeenCalledTimes(1)
  })
})
