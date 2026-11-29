// Phase 7 review fixes: big pulls, stale rounds, rejoin times, lost sessions, oversized items, device count.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createFakeSupabase } from './helpers/fakeSupabase'
import { useLibraryStore } from '../stores/libraryStore'
import { useSyncStore } from '../stores/syncStore'
import { __resetSyncEngine, createPairingCode, joinWithCode, leaveSync, refreshDeviceCount, syncNow } from '../services/sync/syncEngine'
import type { TrackSnapshot } from '../stores/libraryTypes'

const snap = (id: string, title = id): TrackSnapshot => ({ id, title, artist: 'A', duration: 200, source: 'youtube', youtubeVideoId: id, createdAt: 1, updatedAt: 1 })
const SESSION = 'auralith-sync-session-v1'
const STATE = 'auralith-sync-state-v1'

interface Device {
  storage: Record<string, string>
  library: { playlists: ReturnType<typeof useLibraryStore.getState>['playlists']; likedTracks: TrackSnapshot[] }
}
const newDevice = (): Device => ({ storage: {}, library: { playlists: [], likedTracks: [] } })
let current: Device | null = null
function switchTo(d: Device) {
  if (current) {
    current.storage = { ...localStorage } as Record<string, string>
    const l = useLibraryStore.getState()
    current.library = { playlists: l.playlists, likedTracks: l.likedTracks }
  }
  localStorage.clear()
  Object.entries(d.storage).forEach(([k, v]) => localStorage.setItem(k, v))
  useLibraryStore.setState({ ...d.library, likedTrackIds: d.library.likedTracks.filter((t) => !t.deletedAt).map((t) => t.id) })
  __resetSyncEngine()
  current = d
}
const lib = () => useLibraryStore.getState()
const live = (name: string) => lib().playlists.find((p) => p.name === name && !p.deletedAt)
const pullCalls = () => fake.fetchMock.mock.calls.filter(([u]) => String(u).includes('/rest/v1/library_items')).length
const signups = () => fake.fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/auth/v1/signup')).length
const expireSession = () => {
  const s = JSON.parse(localStorage.getItem(SESSION)!)
  localStorage.setItem(SESSION, JSON.stringify({ ...s, expiresAt: 0 }))
}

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
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  useLibraryStore.setState({ playlists: [], likedTracks: [], likedTrackIds: [] })
  useSyncStore.setState({ status: 'off', error: null, deviceCount: null, pairingCode: null })
})

async function bigGroup(tracks: number) {
  const pc = newDevice()
  switchTo(pc)
  const pl = lib().createPlaylist('Big')
  for (let i = 0; i < tracks; i++) lib().addTrackToPlaylist(pl.id, snap(`t${i}`))
  const code = await createPairingCode()
  await syncNow()
  return { pc, code }
}

describe('Phase 7 review fixes', () => {
  it('a pull of more than one page (1200 tracks) keeps every track and tombstones nothing', async () => {
    const { code } = await bigGroup(1200)
    switchTo(newDevice())
    expect(await joinWithCode(code)).toBe('ok')
    expect(live('Big')?.trackIds.length).toBe(1200)
    await syncNow()
    expect(live('Big')?.trackIds.length).toBe(1200)
    expect([...fake.rows.values()].filter((r) => r.deleted)).toEqual([])
    const code2 = await createPairingCode()
    switchTo(newDevice())
    await joinWithCode(code2)
    expect(live('Big')?.trackIds.length).toBe(1200)
  })

  it('a page that fails mid-pull applies nothing; the next round gets everything', async () => {
    const { code } = await bigGroup(1200)
    switchTo(newDevice())
    const before = pullCalls()
    const real = fake.fetchMock.getMockImplementation()!
    fake.fetchMock.mockImplementation(async (input, init) => {
      if (String(input).includes('/rest/v1/library_items') && pullCalls() === before + 2) throw new TypeError('Failed to fetch')
      return real(input, init)
    })
    expect(await joinWithCode(code)).toBe('ok')
    expect(useSyncStore.getState().status).toBe('offline')
    expect(live('Big')).toBeUndefined()
    expect(JSON.parse(localStorage.getItem(STATE)!).cursor).toBe(0)
    fake.fetchMock.mockImplementation(real)
    await syncNow()
    expect(live('Big')?.trackIds.length).toBe(1200)
  })

  it('rejoining does not undo newer edits the group made meanwhile', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(1_000_000)
    const pc = newDevice()
    const phone = newDevice()
    switchTo(pc)
    const pl = lib().createPlaylist('Old name')
    const code = await createPairingCode()
    await syncNow()
    switchTo(phone)
    await joinWithCode(code)
    await leaveSync()
    vi.setSystemTime(2_000_000)
    switchTo(pc)
    lib().renamePlaylist(pl.id, 'New name')
    await syncNow()
    const code2 = await createPairingCode()
    vi.setSystemTime(3_000_000)
    switchTo(phone)
    expect(await joinWithCode(code2)).toBe('ok')
    expect(lib().playlists.find((p) => p.id === pl.id)?.name).toBe('New name')
    expect([...fake.rows.values()].find((r) => r.kind === 'playlist')?.data.name).toBe('New name')
  })

  it('a refresh token the server rejects: sync goes off with a message, no silent new user, library kept', async () => {
    switchTo(newDevice())
    lib().createPlaylist('Mine')
    await createPairingCode()
    await syncNow()
    expireSession()
    fake.rejectRefresh(true)
    const n = signups()
    await syncNow()
    expect(signups()).toBe(n)
    expect(useSyncStore.getState().status).toBe('off')
    expect(useSyncStore.getState().error).toMatch(/sync link toot gaya/)
    expect(live('Mine')).toBeTruthy()
    expect(localStorage.getItem(SESSION)).toBeNull()
    fake.rejectRefresh(false)
    expect(await createPairingCode()).toMatch(/-/) // pairs again with a fresh identity
  })

  it('a device not syncing yet with a dead identity signs in fresh once when making a code', async () => {
    switchTo(newDevice())
    localStorage.setItem(SESSION, JSON.stringify({ accessToken: 'tok-x', refreshToken: 'ref-x', expiresAt: 0, userId: 'x' }))
    fake.rejectRefresh(true)
    expect(await createPairingCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)
  })

  it('leaving while a round is in flight: the round drops its results, sync stays off', async () => {
    switchTo(newDevice())
    lib().createPlaylist('Here')
    await createPairingCode()
    await syncNow()
    lib().createPlaylist('Edit during round')
    const round = syncNow()
    await leaveSync()
    await round
    expect(useSyncStore.getState().status).toBe('off')
    expect(JSON.parse(localStorage.getItem(STATE)!)).toMatchObject({ enabled: false, cursor: 0, items: {} })
    expect(lib().playlists.map((p) => p.name).sort()).toEqual(['Edit during round', 'Here'])
  })

  it('an item too large for the server stays local; everything else still syncs', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    switchTo(newDevice())
    lib().toggleLike(snap('huge', 'x'.repeat(5000)))
    lib().createPlaylist('Normal')
    await createPairingCode()
    await syncNow()
    expect(useSyncStore.getState().status).toBe('synced')
    expect([...fake.rows.values()].some((r) => r.data.name === 'Normal')).toBe(true)
    expect([...fake.rows.values()].some((r) => r.item_id === 'huge')).toBe(false)
    expect(warn).toHaveBeenCalled()
  })

  it('device count: 1 alone, 2 after pairing, cleared after leaving', async () => {
    const pc = newDevice()
    switchTo(pc)
    const code = await createPairingCode()
    await refreshDeviceCount()
    expect(useSyncStore.getState().deviceCount).toBe(1)
    switchTo(newDevice())
    await joinWithCode(code)
    await refreshDeviceCount()
    expect(useSyncStore.getState().deviceCount).toBe(2)
    await leaveSync()
    expect(useSyncStore.getState().deviceCount).toBeNull()
  })
})
