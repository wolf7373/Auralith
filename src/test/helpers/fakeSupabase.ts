/**
 * In-memory stand-in for the Phase 7 Supabase backend (supabase/migrations/0001_cloud_sync.sql), served over a fake
 * fetch (migrations 0001-0004). Mirrors the SQL rules: reads filtered to the caller's group (the RLS policy), newer updated_at wins,
 * codes hashed + 10 min + single use, 5 wrong tries in 15 min = throttled, a group nobody is in is dropped with its
 * items, data must be under 4 KB. jsonb key reordering is imitated.
 * It is NOT a substitute for running the SQL tests against the real project.
 */
import { vi } from 'vitest'

interface Row {
  group: string
  kind: string
  item_id: string
  data: Record<string, unknown>
  deleted: boolean
  updated_at: number
  revision: number
}

const jsonbReorder = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(jsonbReorder)
  if (v && typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined)
    return Object.fromEntries(entries.reverse().map(([k, x]) => [k, jsonbReorder(x)]))
  }
  return v
}

export function createFakeSupabase(url = 'https://fake.supabase.co') {
  let nextUser = 1
  let nextGroup = 1
  let revision = 0
  let clock = 0 // fake "now()" in ms, moved by tests
  const members = new Map<string, string>() // user -> group
  const rows = new Map<string, Row>()
  const codes = new Map<string, { group: string; expires: number; used: boolean }>()
  const wrongTries = new Map<string, number[]>()
  let online = true
  let refreshRejected = false
  const dropIfEmpty = (group: string) => {
    if ([...members.values()].includes(group)) return
    for (const [k, r] of rows) if (r.group === group) rows.delete(k)
  }

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
  const userOf = (init?: RequestInit) => {
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
    return auth.replace('Bearer tok-', '')
  }
  const ensureGroup = (uid: string) => {
    if (!members.has(uid)) members.set(uid, `g${nextGroup++}`)
    return members.get(uid)!
  }
  const session = (uid: string) => ({ access_token: `tok-${uid}`, refresh_token: `ref-${uid}`, expires_in: 3600, user: { id: uid } })

  const rpcs: Record<string, (uid: string, args: Record<string, unknown>) => Response> = {
    create_pairing_code: (uid) => {
      const group = ensureGroup(uid)
      for (const [k, c] of codes) if (c.group === group && !c.used) codes.delete(k)
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      const raw = Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * 32)]).join('')
      codes.set(`hash:${raw}`, { group, expires: clock + 10 * 60_000, used: false })
      return json(`${raw.slice(0, 4)}-${raw.slice(4)}`)
    },
    redeem_pairing_code: (uid, args) => {
      const tries = (wrongTries.get(uid) ?? []).filter((t) => t > clock - 15 * 60_000)
      if (tries.length >= 5) return json({ message: 'throttled', code: 'P0001' }, 400)
      const norm = String(args.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
      const c = codes.get(`hash:${norm}`)
      if (!c || c.used || c.expires <= clock) {
        wrongTries.set(uid, [...tries, clock])
        return json(null)
      }
      c.used = true
      const old = members.get(uid)
      members.set(uid, c.group)
      if (old && old !== c.group) dropIfEmpty(old)
      return json(c.group)
    },
    leave_sync_group: (uid) => {
      const old = members.get(uid)
      members.delete(uid)
      if (old) dropIfEmpty(old)
      return json(null)
    },
    group_device_count: (uid) => {
      const group = members.get(uid)
      return json(group ? [...members.values()].filter((g) => g === group).length : 0)
    },
    push_library_items: (uid, args) => {
      const group = members.get(uid)
      if (!group) return json({ message: 'no_group' }, 400)
      const items = args.items as Array<Omit<Row, 'group' | 'revision'>>
      if (items.some((it) => JSON.stringify(it.data ?? {}).length >= 4096))
        return json({ message: 'new row violates check constraint "library_items_data_check"', code: '23514' }, 400)
      let written = 0
      for (const it of items) {
        const key = `${group}|${it.kind}|${it.item_id}`
        const prev = rows.get(key)
        if (prev && !(it.updated_at > prev.updated_at)) continue
        rows.set(key, { ...it, data: jsonbReorder(it.data) as Record<string, unknown>, group, revision: ++revision })
        written++
      }
      return json(written)
    },
  }

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!online) throw new TypeError('Failed to fetch')
    const u = new URL(String(input))
    if (!u.href.startsWith(url)) return json({ message: 'wrong host' }, 404)
    if (u.pathname === '/auth/v1/signup') return json(session(`u${nextUser++}`))
    if (u.pathname === '/auth/v1/token') {
      const body = JSON.parse(String(init?.body)) as { refresh_token: string }
      if (refreshRejected) return json({ msg: 'Invalid Refresh Token: Refresh Token Not Found' }, 400)
      return json(session(body.refresh_token.replace('ref-', '')))
    }
    const uid = userOf(init)
    if (!uid) return json({ message: 'JWT required' }, 401)
    const rpc = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1]
    if (rpc) return rpcs[rpc]!(uid, JSON.parse(String(init?.body || '{}')))
    if (u.pathname === '/rest/v1/library_items') {
      const group = members.get(uid) // RLS: own group only
      const since = Number(u.searchParams.get('revision')?.replace('gt.', '') ?? 0)
      const limit = Number(u.searchParams.get('limit') ?? 1000)
      const out = [...rows.values()]
        .filter((r) => r.group === group && r.revision > since)
        .sort((a, b) => a.revision - b.revision)
        .slice(0, limit)
        .map(({ group: _g, ...r }) => (void _g, r))
      return json(out)
    }
    return json({ message: 'not found' }, 404)
  })

  return {
    url,
    fetchMock,
    rows,
    members,
    setOnline: (v: boolean) => void (online = v),
    rejectRefresh: (v: boolean) => void (refreshRejected = v),
    advance: (ms: number) => void (clock += ms),
  }
}
