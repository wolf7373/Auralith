/**
 * Minimal Supabase client over fetch (user decision 2026-11-29: no @supabase/supabase-js package).
 * Only the public anon key is used (VITE_SUPABASE_ANON_KEY); never a service_role key. Each device signs in as an
 * anonymous user; its refresh token lives in localStorage so the same device keeps the same identity.
 */
const SESSION_KEY = 'auralith-sync-session-v1'

export interface SyncConfig {
  url: string
  anonKey: string
}

interface Session {
  accessToken: string
  refreshToken: string
  expiresAt: number // ms
  userId: string
}

export class SyncHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

/** getSession() error when the stored identity can no longer be refreshed (this device is out of its group). */
export const SESSION_LOST = 'session_lost'

export function readSyncConfig(env: Record<string, string | undefined> = import.meta.env): SyncConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey || !/^https:\/\/[^/]+$/.test(url)) return null
  return { url, anonKey }
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function saveSession(s: Session | null): void {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // storage full / blocked: the device signs in again next time
  }
}

export function clearSyncSession(): void {
  saveSession(null)
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string; msg?: string; error_description?: string }
    return body.message || body.msg || body.error_description || `HTTP ${res.status}`
  } catch {
    return `HTTP ${res.status}`
  }
}

function toSession(body: { access_token: string; refresh_token: string; expires_in: number; user: { id: string } }): Session {
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: Date.now() + body.expires_in * 1000,
    userId: body.user.id,
  }
}

export const REQUEST_TIMEOUT_MS = 15_000

/** fetch with a time limit. A stuck request (weak mobile signal) would otherwise keep sync "Syncing…" forever and
 * block every later round; on timeout it fails like a network error (TypeError), so the engine shows Offline. */
async function timedFetch(input: string, init: RequestInit): Promise<Response> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(input, { ...init, signal: ctrl.signal })
  } catch (err) {
    if (ctrl.signal.aborted) throw new TypeError('Request timed out')
    throw err
  } finally {
    clearTimeout(timer)
  }
}

async function authCall(cfg: SyncConfig, path: string, body: unknown): Promise<Session> {
  const res = await timedFetch(`${cfg.url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new SyncHttpError(res.status, await readError(res))
  const session = toSession(await res.json())
  saveSession(session)
  return session
}

let inflight: Promise<Session> | null = null

/** A valid session: the stored one, refreshed when it expires within a minute, or a new anonymous sign-in. */
export function getSession(cfg: SyncConfig): Promise<Session> {
  if (inflight) return inflight
  inflight = (async () => {
    const current = loadSession()
    if (current && current.expiresAt - Date.now() > 60_000) return current
    if (current) {
      try {
        return await authCall(cfg, 'token?grant_type=refresh_token', { refresh_token: current.refreshToken })
      } catch (err) {
        // offline, rate limit, server trouble: keep the old identity and try again later
        if (!(err instanceof SyncHttpError) || err.status >= 500 || err.status === 429) throw err
        saveSession(null) // refresh token rejected: never sign up silently as a new user outside the group
        throw new SyncHttpError(401, SESSION_LOST)
      }
    }
    return authCall(cfg, 'signup', {}) // anonymous sign-in, only when this device has no identity yet
  })().finally(() => {
    inflight = null
  })
  return inflight
}

async function authedFetch(cfg: SyncConfig, path: string, init: RequestInit = {}): Promise<Response> {
  const session = await getSession(cfg)
  const res = await timedFetch(`${cfg.url}${path}`, {
    ...init,
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  if (!res.ok) throw new SyncHttpError(res.status, await readError(res))
  return res
}

export async function rpc<T>(cfg: SyncConfig, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const res = await authedFetch(cfg, `/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

export async function selectRows<T>(cfg: SyncConfig, table: string, query: string): Promise<T[]> {
  const res = await authedFetch(cfg, `/rest/v1/${table}?${query}`, { method: 'GET' })
  return (await res.json()) as T[]
}
