/**
 * Cloud sync engine (Phase 7). Push local changes, pull the group's newer rows, rebuild the library.
 * Opt-in: nothing talks to Supabase until this device makes or enters a pairing code.
 * Local state (localStorage 'auralith-sync-state-v1'): on/off, pull cursor, last known items, unpushed keys.
 */
import { useLibraryStore } from '../../stores/libraryStore'
import { useSyncStore } from '../../stores/syncStore'
import { clearSyncSession, readSyncConfig, rpc, selectRows, SyncHttpError, type SyncConfig } from './supabaseClient'
import { applyNewer, diffLocal, itemKey, itemsToLibrary, libraryToDrafts, type ItemMap, type SyncItem } from './syncItems'
import { CODE_TTL_MS, formatCode, normalizeCode } from './pairingCode'

const STATE_KEY = 'auralith-sync-state-v1'
const PUSH_BATCH = 500
const PULL_PAGE = 1000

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

export const isSyncEnabled = () => state.enabled
export const syncConfig = (): SyncConfig | null => readSyncConfig()

/** Records local library edits as pending items. Synchronous, so nothing can slip in before a rebuild. */
function captureLocal(): void {
  const lib = useLibraryStore.getState()
  const changes = diffLocal(libraryToDrafts(lib.playlists, lib.likedTracks), state.items, Date.now())
  applyNewer(state.items, changes)
  for (const c of changes) state.pending[itemKey(c.kind, c.item_id)] = true
}

async function cycle(cfg: SyncConfig): Promise<void> {
  captureLocal()
  save(state)

  const keys = Object.keys(state.pending)
  for (let i = 0; i < keys.length; i += PUSH_BATCH) {
    const batch = keys.slice(i, i + PUSH_BATCH)
    const items = batch.map((k) => state.items[k]).filter((x): x is SyncItem => !!x)
    await rpc<number>(cfg, 'push_library_items', { items })
    batch.forEach((k) => delete state.pending[k])
    save(state)
  }

  let remoteChanged = 0
  for (;;) {
    const rows = await selectRows<SyncItem & { revision: number }>(
      cfg,
      'library_items',
      `select=kind,item_id,data,deleted,updated_at,revision&revision=gt.${state.cursor}&order=revision.asc&limit=${PULL_PAGE}`
    )
    captureLocal() // edits made while waiting on the network stay local changes, never overwritten
    remoteChanged += applyNewer(state.items, rows)
    if (rows.length) state.cursor = Math.max(state.cursor, ...rows.map((r) => Number(r.revision)))
    save(state)
    if (rows.length < PULL_PAGE) break
  }

  if (remoteChanged > 0) {
    const { playlists, likedTracks } = itemsToLibrary(state.items)
    const likedTrackIds = likedTracks.filter((t) => !t.deletedAt).map((t) => t.id)
    useLibraryStore.setState({ playlists, likedTracks, likedTrackIds })
  }
}

/** One sync round; calls during a round coalesce into one more round. */
export function syncNow(): Promise<void> {
  const store = useSyncStore.getState()
  const cfg = readSyncConfig()
  if (!cfg) return Promise.resolve(store.setStatus('disabled'))
  if (!state.enabled) return Promise.resolve(store.setStatus('off'))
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
        const offline = err instanceof TypeError // fetch network failure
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

function markAllPending(): void {
  captureLocal()
  for (const k of Object.keys(state.items)) state.pending[k] = true
}

/** First device (or "add another device"): turns sync on here and returns a fresh XXXX-XXXX code (10 min). */
export async function createPairingCode(): Promise<string> {
  const cfg = readSyncConfig()
  if (!cfg) throw new Error('disabled')
  const code = await rpc<string>(cfg, 'create_pairing_code')
  if (!state.enabled) {
    state = { ...state, enabled: true }
    markAllPending()
    save(state)
  }
  useSyncStore.getState().setPairingCode(code, Date.now() + CODE_TTL_MS)
  void syncNow()
  return code
}

export type JoinResult = 'ok' | 'invalid_code' | 'throttled' | 'disabled'

/** Second device: joins the group behind the code; this device's library is merged into it. */
export async function joinWithCode(input: string): Promise<JoinResult> {
  const cfg = readSyncConfig()
  if (!cfg) return 'disabled'
  const raw = normalizeCode(input)
  if (!raw) return 'invalid_code'
  try {
    const group = await rpc<string | null>(cfg, 'redeem_pairing_code', { code: formatCode(raw) })
    if (!group) return 'invalid_code'
  } catch (err) {
    if (err instanceof SyncHttpError && /throttled/.test(err.message)) return 'throttled'
    throw err
  }
  state = { ...state, enabled: true, cursor: 0 }
  markAllPending()
  save(state)
  await syncNow()
  return 'ok'
}

/** This device stops syncing. Its library stays on the device; the group keeps its data for the others. */
export async function leaveSync(): Promise<void> {
  const cfg = readSyncConfig()
  if (cfg && state.enabled) await rpc(cfg, 'leave_sync_group').catch(() => {})
  state = empty()
  save(state)
  clearSyncSession()
  useSyncStore.getState().setPairingCode(null)
  useSyncStore.getState().setStatus(cfg ? 'off' : 'disabled')
}

/** Tests only. */
export function __resetSyncEngine(): void {
  state = load()
  running = null
  again = false
}
