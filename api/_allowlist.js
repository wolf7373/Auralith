/**
 * Shared allowlist for Vercel serverless proxy (/api/proxy.js) and search proxy.
 * Must be kept strictly synchronized with src/services/search/proxyAllowlist.ts.
 */

export const ALLOWED_HOSTS = new Set([
  'pipedapi.ducks.party',
  'yt.chocolatemoo53.com',
  'api.piped.private.coffee',
  'invidious.materialio.us',
  'invidious.projectsegfau.lt',
  'inv.bp.projectsegfau.lt',
  'yewtu.be',
  'iv.ggtyler.dev',
  'invidious.nerdvpn.de',
  'inv.nadeko.net',
  'invidious.tiekoetter.com',
  'pipedapi.leptons.xyz',
  'pipedapi.r4fo.com',
  'pipedapi.kavin.rocks',
  'invidious.lunar.icu',
  'piped-api.lunar.icu',
  'lrclib.net',
  'open.spotify.com',
])

export const ALLOWED_PATH_PATTERNS = [
  '/search',
  '/suggestions',
  '/streams/',
  '/api/v1/search',
  '/api/v1/videos/',
  '/api/v1/captions',
  '/api/get',
  '/api/search',
  '/nextpage/search',
  '/embed/playlist',
  '/embed/album',
  '/embed/track',
  '/oembed',
]

export function isAllowedProxyTarget(target) {
  if (!target || typeof target !== 'string') return false
  try {
    const url = new URL(target)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false

    const host = url.hostname.toLowerCase()
    if (!ALLOWED_HOSTS.has(host)) return false

    const pathname = url.pathname.toLowerCase()
    const isAllowedPath = ALLOWED_PATH_PATTERNS.some((pat) => {
      if (pat.endsWith('/')) {
        return pathname.startsWith(pat)
      }
      return pathname === pat || pathname.startsWith(pat + '/')
    })

    return isAllowedPath
  } catch {
    return false
  }
}
