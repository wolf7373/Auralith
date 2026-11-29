/**
 * Cloud sync engine (Phase 7). Push local changes, pull the group's newer rows, rebuild the library.
 * Opt-in: nothing talks to Supabase until this device makes or enters a pairing code.
 * Local state (localStorage 'auralith-sync-state-v1'): on/off, pull cursor, last known items, unpushed keys.
 */
import { useLibraryStore } from '../../stores/libraryStore'
import { useSyncStore } from '../../stores/syncStore'
import { clearSyncSession, readSyncConfig, rpc, selectRows, SESSION_LOST, SyncHttpError, type SyncConfig } from './supabaseClient'
import { applyNewer, diffLocal, itemKey, itemsToLibrary, libraryToDrafts, stableJson, type ItemMap, type SyncItem } from './syncItems'
import { CODE_TTL_MS, formatCode, normalizeCode } from './pairingCode'

const STATE_KEY = 'auralith-sync-state-v1'
const PUSH_BATCH = 500
const PULL_PAGE = 1000
const MAX_ITEM_ID = 300
const MAX_DATA_BYTES = 3500 // the server refuses data of 4 KB and more; leave room for jsonb overhead
const LOST_TEXT = 'Is device ka sync link toot gaya. Doosre device par naya code banao aur yahan dobara jodo.'

interface LocalSyncState {
  enabled: boolean
  cursor: number
  items: ItemMap
  pending: Record<string, true>
}

const empty = (): LocalSyncState => ({ enabled: false, cursor: 0, items: {}, pending: {} })

function load(): LocalSyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    return raw ? { ...empty(), ...(JSON.parse(raw) as LocalSyncState) } : empty()
  } catch {
    return empty()
  }
}

function save(s: LocalSyncState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s))
  } catch {
    // quota: kept in memory, retried next sync
  }
}

let state = load()
let running: Promise<void> | null = null
let again = false
let switching = false

export const isSyncEnabled = () => state.enabled
export const syncConfig = (): SyncConfig | null => readSyncConfig()

/** Thrown in a round whose device state was replaced (join or leave) while it waited on the network. */
class StaleRound extends Error {}

const isLost = (err: unknown) => err instanceof SyncHttpError && err.message === SESSION_LOST
const pushable = (it: SyncItem) =>
  it.item_id.length <= MAX_ITEM_ID && new TextEncoder().encode(stableJson(it.data)).length < MAX_DATA_BYTES

/** Records local library edits as pending items. Synchronous, so nothing can slip in before a rebuild. */
function captureLocal(): void {
  const lib = useLibraryStore.getState()
  const changes = diffLocal(libraryToDrafts(lib.playlists, lib.likedTracks), state.items, Date.now())
  applyNewer(state.items, changes)
  for (const c of changes) state.pending[itemKey(c.kind, c.item_id)] = true
}

async function cycle(cfg: SyncConfig): Promise<void> {
  const mine = state
  const check = () => {
    if (state !== mine) throw new StaleRound()
  }
  captureLocal()
  save(state)

  const keys = Object.keys(state.pending)
  for (let i = 0; i < keys.length; i += PUSH_BATCH) {
    const batch = keys.slice(i, i + PUSH_BATCH)
    const items = batch.map((k) => state.items[k]).filter((x): x is SyncItem => !!x)
    const good = items.filter(pushable)
    // one oversized item must not block every later sync: it stays on this device only
    if (good.length < items.length) console.warn('[sync] items too large to sync, kept local:', items.length - good.length)
    if (good.length) await rpc<number>(cfg, 'push_library_items', { items: good })
    check()
    batch.forEach((k) => delete state.pending[k])
    save(state)
  }

  // Pull every page first, then apply them together. Applying page 1 before the library is rebuilt would make the
  // next captureLocal() read page-1 items as "removed on this device" and tombstone them. A failed page applies nothing.
  const pulled: SyncItem[] = []
  let cursor = state.cursor
  for (;;) {
    const rows = await selectRows<SyncItem & { revision: number }>(
      cfg,
      'library_items',
      `select=kind,item_id,data,deleted,updated_at,revision&revision=gt.${cursor}&order=revision.asc&limit=${PULL_PAGE}`
    )
    check()
    for (const { kind, item_id, data, deleted, updated_at } of rows) pulled.push({ kind, item_id, data, deleted, updated_at })
    if (rows.length) cursor = Math.max(cursor, ...rows.map((r) => Number(r.revision)))
    if (rows.length < PULL_PAGE) break
  }

  captureLocal() // edits made while waiting on the network stay local changes, never overwritten
  const remoteChanged = applyNewer(state.items, pulled)
  state.cursor = cursor
  if (remoteChanged > 0) {
    const { playlists, likedTracks } = itemsToLibrary(state.items)
    const likedTrackIds = likedTracks.filter((t) => !t.deletedAt).map((t) => t.id)
    useLibraryStore.setState({ playlists, likedTracks, likedTrackIds })
  }
  save(state)
}

/** One sync round; calls during a round coalesce into one more round. */
export function syncNow(): Promise<void> {
  const store = useSyncStore.getState()
  const cfg = readSyncConfig()
  if (!cfg) return Promise.resolve(store.setStatus('disabled'))
  if (!state.enabled) return Promise.resolve(store.setStatus('off', store.error))
  if (switching) return Promise.resolve()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(store.setStatus('offline'))
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      store.setStatus('syncing')
      try {
        await cycle(cfg)
        store.setLastSyncedAt(Date.now())
        store.setStatus('synced')
      } catch (err) {
        if (err instanceof StaleRound) break
        if (isLost(err)) {
          dropLostSession()
          break
        }
        const offline = err instanceof TypeError // fetch network failure or timeout
        store.setStatus(offline ? 'offline' : 'error', offline ? null : errorText(err))
        break
      }
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Sync failed'
}

/** The sign-in can no longer be refreshed, so this device is out of its group. Keep the library, ask to pair again. */
function dropLostSession(): void {
  state = empty()
  save(state)
  clearSyncSession()
  const store = useSyncStore.getState()
  store.setPairingCode(null)
  store.setDeviceCount(null)
  store.setStatus('off', LOST_TEXT)
}

/** Waits for the round in flight, so a join or leave never mixes with it. Caller resets `switching`. */
async function settle(): Promise<void> {
  switching = true
  await running?.catch(() => {})
}

/** A device that is not syncing yet may hold a dead identity: then it simply signs in fresh, once. */
async function firstCall<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call()
  } catch (err) {
    if (!isLost(err)) throw err
    if (state.enabled) {
      dropLostSession()
      throw new Error(LOST_TEXT)
    }
    return call()
  }
}

/** How many devices are in this device's group (shown in Settings). Best effort: keeps the last count on failure. */
export async function refreshDeviceCount(): Promise<void> {
  const cfg = readSyncConfig()
  if (!cfg || !state.enabled) return useSyncStore.getState().setDeviceCount(null)
  try {
    useSyncStore.getState().setDeviceCount(await rpc<number>(cfg, 'group_device_count'))
  } catch {
    // offline: keep the last known count
  }
}

function markAllPending(): void {
  captureLocal()
  for (const k of Object.keys(state.items)) state.pending[k] = true
}

/** First device (or "add another device"): turns sync on here and returns a fresh XXXX-XXXX code (10 min). */
export async function createPairingCode(): Promise<string> {
  const cfg = readSyncConfig()
  if (!cfg) throw new Error('disabled')
  const code = await firstCall(() => rpc<string>(cfg, 'create_pairing_code'))
  if (!state.enabled) {
    state = { ...state, enabled: true }
    markAllPending()
    save(state)
  }
  useSyncStore.getState().setPairingCode(code, Date.now() + CODE_TTL_MS)
  void syncNow()
  void refreshDeviceCount()
  return code
}

export type JoinResult = 'ok' | 'invalid_code' | 'throttled' | 'disabled'

/** Second device: joins the group behind the code; this device's library is merged into it. */
export async function joinWithCode(input: string): Promise<JoinResult> {
  const cfg = readSyncConfig()
  if (!cfg) return 'disabled'
  const raw = normalizeCode(input)
  if (!raw) return 'invalid_code'
  await settle()
  try {
    const group = await firstCall(() => rpc<string | null>(cfg, 'redeem_pairing_code', { code: formatCode(raw) }))
    if (!group) return 'invalid_code'
    // a new state object: a round still holding the old one is stale and drops its results
    state = { ...state, items: { ...state.items }, pending: { ...state.pending }, enabled: true, cursor: 0 }
    markAllPending()
    save(state)
  } catch (err) {
    if (err instanceof SyncHttpError && /throttled/.test(err.message)) return 'throttled'
    throw err
  } finally {
    switching = false
  }
  useSyncStore.getState().setPairingCode(null)
  await syncNow()
  void refreshDeviceCount()
  return 'ok'
}

/** This device stops syncing. Its library stays on the device; the group keeps its data for the others. */
export async function leaveSync(): Promise<void> {
  const cfg = readSyncConfig()
  await settle()
  try {
    if (cfg && state.enabled) await rpc(cfg, 'leave_sync_group').catch(() => {})
    state = empty()
    save(state)
    clearSyncSession()
  } finally {
    switching = false
  }
  const store = useSyncStore.getState()
  store.setPairingCode(null)
  store.setDeviceCount(null)
  store.setStatus(cfg ? 'off' : 'disabled')
}

/** Tests only. */
export function __resetSyncEngine(): void {
  state = load()
  running = null
  again = false
  switching = false
}
