/**
 * Vercel Serverless Function: Third-party API proxy.
 * Routes requests to allowlisted upstream search and provider endpoints.
 */

import { isAllowedProxyTarget } from './_allowlist.js'

// Best-effort in-memory rate limiter (per warm function instance): max 120 requests per minute per client IP
// *per upstream host*. The client races every search instance in parallel (14 hosts, 2-3 queries per official
// video lookup), so a single per-IP bucket hit 429 within one search + play and starved LRCLIB lyrics too.
// Keyed per host, each upstream still gets at most 120/min from one IP.
const rateLimitMap = new Map()
const MAX_TRACKED_KEYS = 5000
const RATE_LIMIT_WINDOW_MS = 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 120
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024 // 2 MB

function checkRateLimit(key) {
  const now = Date.now()
  const record = rateLimitMap.get(key)
  if (!record || now - record.startTime > RATE_LIMIT_WINDOW_MS) {
    if (rateLimitMap.size >= MAX_TRACKED_KEYS) {
      for (const [k, r] of rateLimitMap) if (now - r.startTime > RATE_LIMIT_WINDOW_MS) rateLimitMap.delete(k)
    }
    rateLimitMap.set(key, { startTime: now, count: 1 })
    return true
  }
  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return false
  }
  record.count++
  return true
}

function verifySameOrigin(req) {
  const secFetchSite = req.headers['sec-fetch-site']
  if (secFetchSite === 'same-origin' || secFetchSite === 'same-site') {
    return true
  }

  const reqHost = req.headers['x-forwarded-host'] || req.headers.host
  if (!reqHost) return true // In test harnesses or CLI, pass

  const origin = req.headers.origin
  if (origin) {
    try {
      const originHost = new URL(origin).host
      if (originHost === reqHost) return true
    } catch {
      return false
    }
  }

  const referer = req.headers.referer
  if (referer) {
    try {
      const refererHost = new URL(referer).host
      if (refererHost === reqHost) return true
    } catch {
      return false
    }
  }

  // If no Sec-Fetch-Site and neither origin nor referer matched, reject
  if (secFetchSite === 'cross-site') return false
  if (origin || referer) return false

  // Direct address bar navigation or non-browser client without origin/referer
  return true
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Method Not Allowed' }))
    return
  }

  // Same-origin verification
  if (!verifySameOrigin(req)) {
    res.statusCode = 403
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Cross-origin request forbidden' }))
    return
  }

  const parsedUrl = new URL(req.url, 'http://localhost')
  const target = parsedUrl.searchParams.get('target')

  if (!target) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Missing target parameter' }))
    return
  }

  if (!isAllowedProxyTarget(target)) {
    res.statusCode = 403
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Target URL is not allowlisted' }))
    return
  }

  // Best-effort rate limiting, per client IP and upstream host
  const clientIp =
    req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    '127.0.0.1'

  if (!checkRateLimit(`${clientIp}|${new URL(target).hostname.toLowerCase()}`)) {
    res.statusCode = 429
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Too Many Requests: Rate limit 120 req/min per upstream exceeded' }))
    return
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)

  try {
    const upstream = await fetch(target, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: req.headers.accept || 'text/html,application/json,*/*',
      },
    })
    clearTimeout(timer)

    const contentType = upstream.headers.get('content-type') || 'application/json'
    const buffer = await upstream.arrayBuffer()

    if (buffer.byteLength > MAX_RESPONSE_BYTES) {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'Response exceeded 2 MB maximum size limit' }))
      return
    }

    res.statusCode = upstream.status
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
    res.end(Buffer.from(buffer))
  } catch (err) {
    clearTimeout(timer)
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream proxy error' }))
  }
}
