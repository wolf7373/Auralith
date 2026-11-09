import { DEFAULT_SEARCH_INSTANCES } from './instances'

export const ALLOWED_HOSTS = new Set([
  ...DEFAULT_SEARCH_INSTANCES.map((inst) => {
    try {
      return new URL(inst.url).hostname.toLowerCase()
    } catch {
      return ''
    }
  }).filter(Boolean),
  'lrclib.net',
  'open.spotify.com',
])

/**
 * Validates that an upstream proxy target URL belongs strictly to known
 * search instances and supported API endpoints (search, suggestions, video details).
 * Any external or non-whitelisted target returns false and will be rejected with HTTP 403.
 */
export function isAllowedProxyTarget(target: string): boolean {
  if (!target || typeof target !== 'string') return false
  try {
    const url = new URL(target)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false

    const host = url.hostname.toLowerCase()
    if (!ALLOWED_HOSTS.has(host)) return false

    const pathname = url.pathname.toLowerCase()
    const isAllowedPath =
      pathname === '/search' ||
      pathname.startsWith('/search/') ||
      pathname === '/suggestions' ||
      pathname.startsWith('/suggestions/') ||
      pathname.startsWith('/streams/') ||
      pathname === '/api/v1/search' ||
      pathname.startsWith('/api/v1/search/') ||
      pathname.startsWith('/api/v1/videos/') ||
      pathname.startsWith('/api/v1/captions') ||
      pathname === '/api/get' ||
      pathname === '/api/search' ||
      pathname === '/nextpage/search' ||
      pathname.startsWith('/nextpage/search/') ||
      pathname.startsWith('/embed/playlist') ||
      pathname.startsWith('/embed/album') ||
      pathname.startsWith('/embed/track') ||
      pathname === '/oembed'

    return isAllowedPath
  } catch {
    return false
  }
}

