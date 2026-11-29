import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createFakeSupabase } from './helpers/fakeSupabase'
import { useLibraryStore } from '../stores/libraryStore'
import { useSyncStore } from '../stores/syncStore'
import { __resetSyncEngine, createPairingCode, joinWithCode, leaveSync, syncNow } from '../services/sync/syncEngine'
import { diffLocal, itemsToLibrary, libraryToDrafts, applyNewer, stableJson, type ItemMap } from '../services/sync/syncItems'
import { normalizeCode } from '../services/sync/pairingCode'
import { REQUEST_TIMEOUT_MS } from '../services/sync/supabaseClient'
import type { TrackSnapshot } from '../stores/libraryTypes'

const snap = (id: string, title = id): TrackSnapshot => ({ id, title, artist: 'A', duration: 200, source: 'youtube', youtubeVideoId: id, createdAt: 1, updatedAt: 1 })

// A "device" = its own localStorage (sync identity + item store) and its own library.
interface Device {
  storage: Record<string, string>
  library: { playlists: ReturnType<typeof useLibraryStore.getState>['playlists']; likedTracks: TrackSnapshot[] }
}
const newDevice = (): Device => ({ storage: {}, library: { playlists: [], likedTracks: [] } })
let current: Device | null = null
function use(d: Device) {
  if (current) {
    current.storage = { ...localStorage } as Record<string, string>
    const lib = useLibraryStore.getState()
    current.library = { playlists: lib.playlists, likedTracks: lib.likedTracks }
  }
  localStorage.clear()
  Object.entries(d.storage).forEach(([k, v]) => localStorage.setItem(k, v))
  useLibraryStore.setState({ ...d.library, likedTrackIds: d.library.likedTracks.filter((t) => !t.deletedAt).map((t) => t.id) })
  __resetSyncEngine()
  current = d
}
const lib = () => useLibraryStore.getState()
const trackTitles = (playlistName: string) => lib().playlists.find((p) => p.name === playlistName && !p.deletedAt)?.tracks?.map((t) => t.title)

let fake: ReturnType<typeof createFakeSupabase>
beforeEach(() => {
  fake = createFakeSupabase()
  vi.stubEnv('VITE_SUPABASE_URL', fake.url)
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-public-key')
  vi.stubGlobal('fetch', fake.fetchMock)
  current = null
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  localStorage.clear()
  useLibraryStore.setState({ playlists: [], likedTracks: [], likedTrackIds: [] })
})

describe('Phase 7 sync items (pure)', () => {
  it('library -> items -> library is lossless; jsonb key reordering is not a change', () => {
    use(newDevice())
    const pl = lib().createPlaylist('Road')
    lib().addTrackToPlaylist(pl.id, snap('a', 'Song A'))
    lib().addTrackToPlaylist(pl.id, snap('b', 'Song B'))
    lib().toggleLike(snap('c', 'Song C'))
    const store: ItemMap = {}
    applyNewer(store, diffLocal(libraryToDrafts(lib().playlists, lib().likedTracks), store, 1000))
    const back = itemsToLibrary(store)
    expect(back.playlists[0]).toMatchObject({ id: pl.id, name: 'Road', trackIds: ['a', 'b'] })
    expect(back.likedTracks.map((t) => t.id)).toEqual(['c'])
    expect(diffLocal(libraryToDrafts(back.playlists, back.likedTracks), store, 2000)).toEqual([])
    expect(stableJson({ b: 1, a: { d: 2, c: undefined } })).toBe(stableJson({ a: { d: 2 }, b: 1 }))
  })

  it('a removed playlist track becomes a tombstone, not a silent drop', () => {
    use(newDevice())
    const pl = lib().createPlaylist('X')
    lib().addTrackToPlaylist(pl.id, snap('a'))
    const store: ItemMap = {}
    applyNewer(store, diffLocal(libraryToDrafts(lib().playlists, lib().likedTracks), store, 1000))
    lib().removeTrackFromPlaylist(pl.id, 'a')
    const changes = diffLocal(libraryToDrafts(lib().playlists, lib().likedTracks), store, 2000)
    expect(changes.find((c) => c.kind === 'playlist_track')).toMatchObject({ item_id: `${pl.id}|a`, deleted: true })
  })

  it('code format: 8 symbols, no 0/O/1/I, dash and case ignored', () => {
    expect(normalizeCode('abcd-efgh')).toBe('ABCDEFGH')
    expect(normalizeCode('ABCD-EFG0')).toBeNull()
    expect(normalizeCode('ABCD-EFGI')).toBeNull()
    expect(normalizeCode('ABC')).toBeNull()
  })
})

describe('Phase 7 sync between devices (fake backend)', () => {
  it('phone + PC pair with a code: both end with the same playlists and liked songs', async () => {
    const pc = newDevice()
    const phone = newDevice()
    use(pc)
    const road = lib().createPlaylist('Road')
    lib().addTrackToPlaylist(road.id, snap('a', 'Song A'))
    lib().toggleLike(snap('l1', 'Liked 1'))
    const code = await createPairingCode()
    await syncNow()
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)

    use(phone)
    lib().createPlaylist('Gym')
    lib().toggleLike(snap('l2', 'Liked 2'))
    expect(await joinWithCode(code.toLowerCase())).toBe('ok')
    expect(lib().playlists.map((p) => p.name).sort()).toEqual(['Gym', 'Road'])
    expect(trackTitles('Road')).toEqual(['Song A'])
    expect(lib().likedTrackIds.sort()).toEqual(['l1', 'l2'])

    use(pc)
    await syncNow()
    expect(lib().playlists.map((p) => p.name).sort()).toEqual(['Gym', 'Road'])
    expect(lib().likedTrackIds.sort()).toEqual(['l1', 'l2'])
    expect(useSyncStore.getState().status).toBe('synced')
  })

  it('simultaneous edits: different songs added on both devices are both kept; delete and unlike propagate', async () => {
    const pc = newDevice()
    const phone = newDevice()
    use(pc)
    const pl = lib().createPlaylist('Mix')
    lib().toggleLike(snap('l1'))
    const code = await createPairingCode()
    await syncNow()
    use(phone)
    await joinWithCode(code)

    lib().addTrackToPlaylist(pl.id, snap('p', 'From phone')) // phone, offline from the PC's view
    use(pc)
    lib().addTrackToPlaylist(pl.id, snap('c', 'From PC'))
    lib().toggleLike(snap('l1')) // unlike
    await syncNow()
    use(phone)
    await syncNow()
    expect(trackTitles('Mix')?.sort()).toEqual(['From PC', 'From phone'])
    expect(lib().likedTrackIds).toEqual([])

    lib().deletePlaylist(pl.id)
    await syncNow()
    use(pc)
    await syncNow()
    expect(lib().playlists.find((p) => p.id === pl.id)?.deletedAt).toBeTruthy()
    expect(trackTitles('Mix')).toBeUndefined()
  })

  it('a third, unpaired device sees none of the group data', async () => {
    const pc = newDevice()
    use(pc)
    lib().createPlaylist('Private')
    await createPairingCode()
    await syncNow()
    expect(fake.rows.size).toBeGreaterThan(0)

    use(newDevice())
    await createPairingCode() // its own group
    await syncNow()
    expect(lib().playlists).toEqual([])
  })

  it('wrong code and expired code are rejected; 5 wrong tries throttle the device', async () => {
    use(newDevice())
    const code = await createPairingCode()
    use(newDevice())
    fake.advance(10 * 60_000 + 1)
    expect(await joinWithCode(code)).toBe('invalid_code') // expired
    for (let i = 0; i < 4; i++) expect(await joinWithCode('ZZZZ-ZZZZ')).toBe('invalid_code')
    expect(await joinWithCode('ZZZZ-ZZZZ')).toBe('throttled')
    expect(await joinWithCode('not a code')).toBe('invalid_code') // never reaches the server
  })

  it('offline: status Offline, edits kept and pushed when back online', async () => {
    use(newDevice())
    await createPairingCode()
    await syncNow()
    fake.setOnline(false)
    lib().createPlaylist('Later')
    await syncNow()
    expect(useSyncStore.getState().status).toBe('offline')
    fake.setOnline(true)
    await syncNow()
    expect(useSyncStore.getState().status).toBe('synced')
    expect([...fake.rows.values()].some((r) => r.kind === 'playlist' && r.data.name === 'Later')).toBe(true)
  })

  it('a request that hangs times out: status Offline (not stuck on Syncing) and the next round works', async () => {
    use(newDevice())
    await createPairingCode()
    await syncNow()
    vi.useFakeTimers()
    try {
      fake.fetchMock.mockImplementationOnce((_input, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      }))
      lib().createPlaylist('Slow net')
      const round = syncNow()
      expect(useSyncStore.getState().status).toBe('syncing')
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1)
      await round
      expect(useSyncStore.getState().status).toBe('offline')
    } finally {
      vi.useRealTimers()
    }
    await syncNow()
    expect(useSyncStore.getState().status).toBe('synced')
    expect([...fake.rows.values()].some((r) => r.data.name === 'Slow net')).toBe(true)
  })

  it('leaving stops sync on this device and keeps its library', async () => {
    use(newDevice())
    lib().createPlaylist('Keep')
    await createPairingCode()
    await syncNow()
    await leaveSync()
    expect(useSyncStore.getState().status).toBe('off')
    expect(lib().playlists.map((p) => p.name)).toEqual(['Keep'])
    expect(localStorage.getItem('auralith-sync-session-v1')).toBeNull()
  })

  it('no Supabase config: sync is disabled and nothing is fetched', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    use(newDevice())
    await syncNow()
    expect(useSyncStore.getState().status).toBe('disabled')
    expect(fake.fetchMock).not.toHaveBeenCalled()
  })
})
