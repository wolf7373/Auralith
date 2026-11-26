import { describe, it, expect, vi, afterEach } from 'vitest'
// @ts-expect-error -- plain JS Vercel function, no type declarations
import proxy from '../../api/proxy.js'

interface MockRes { statusCode: number; headers: Record<string, string>; body: string }

function call(target: string | null, ip: string, headers: Record<string, string> = {}): Promise<MockRes> {
  return new Promise((resolve) => {
    const url = target === null ? '/api/proxy' : `/api/search-proxy?target=${encodeURIComponent(target)}`
    const req = { method: 'GET', url, headers: { host: 'auralith.vercel.app', 'x-forwarded-for': ip, 'sec-fetch-site': 'same-origin', ...headers }, socket: {} }
    const res = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      setHeader(k: string, v: string) { this.headers[k.toLowerCase()] = v },
      end(b?: Buffer | string) { resolve({ statusCode: this.statusCode, headers: this.headers, body: b ? b.toString() : '' }) },
    }
    void proxy(req, res)
  })
}

const instance = (host: string) => `https://${host}/api/v1/search?q=arijit%20singh&type=video`
const okUpstream = () => vi.fn().mockImplementation(async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }))

describe('api/proxy.js (production /api/proxy and /api/search-proxy): rate limit per client IP and upstream host', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('a parallel fan-out over many instances does not exhaust the limit; one host past 120/min gets 429', async () => {
    const fetchMock = okUpstream()
    vi.stubGlobal('fetch', fetchMock)
    const ip = '198.51.100.1'
    // 14 instances x 9 rounds = 126 requests in one minute (a search + an official-video lookup): no 429.
    const hosts = ['yewtu.be', 'inv.nadeko.net', 'iv.ggtyler.dev', 'invidious.nerdvpn.de', 'invidious.tiekoetter.com', 'yt.chocolatemoo53.com',
      'invidious.projectsegfau.lt', 'inv.bp.projectsegfau.lt', 'invidious.lunar.icu', 'pipedapi.ducks.party', 'pipedapi.leptons.xyz',
      'pipedapi.r4fo.com', 'pipedapi.kavin.rocks', 'piped-api.lunar.icu']
    const fanOut = await Promise.all(Array.from({ length: 9 }, () => hosts.map((h) => call(instance(h), ip))).flat())
    expect(fanOut.map((r) => r.statusCode).filter((s) => s !== 200)).toEqual([])

    // LRCLIB is not starved by the search fan-out.
    expect((await call('https://lrclib.net/api/get?track_name=Ruaan&artist_name=Arijit%20Singh', ip)).statusCode).toBe(200)

    // One upstream from one IP: 120 per minute, then 429 (yewtu.be already has 9).
    for (let i = 0; i < 111; i++) expect((await call(instance('yewtu.be'), ip)).statusCode).toBe(200)
    const limited = await call(instance('yewtu.be'), ip)
    expect(limited.statusCode).toBe(429)
    expect(JSON.parse(limited.body).error).toMatch(/120 req\/min/)
    expect((await call(instance('yewtu.be'), '198.51.100.2')).statusCode).toBe(200) // another client
    expect((await call(instance('inv.nadeko.net'), ip)).statusCode).toBe(200) // another upstream
  })

  it('rejected requests never reach upstream: non-allowlisted 403, cross-origin 403, missing target 400', async () => {
    const fetchMock = okUpstream()
    vi.stubGlobal('fetch', fetchMock)
    expect((await call('https://example.com/search?q=x', '198.51.100.3')).statusCode).toBe(403)
    expect((await call('https://lrclib.net/api/admin', '198.51.100.3')).statusCode).toBe(403)
    expect((await call('https://lrclib.net/api/get?x=1', '198.51.100.3', { 'sec-fetch-site': 'cross-site' })).statusCode).toBe(403)
    expect((await call(null, '198.51.100.3')).statusCode).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
