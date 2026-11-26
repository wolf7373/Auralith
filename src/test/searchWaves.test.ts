import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { raceInstancesInWaves, AllInstancesFailedError, WAVE_DELAY_MS } from '../services/search/instanceWaves'
import {
  executeSearch,
  clearSearchCache,
  setSearchInstances,
  resetSearchInstances,
  resetInstanceHealth,
  getInstanceHealthSnapshot,
  type ProviderInstance,
} from '../services/search'
import { resolveOfficialVideo, clearResolverCache, resetOverrideToAuto } from '../services/playback/videoResolver'
import type { Track } from '../types'

// Fan-out reduction: instances are asked in waves of 3 (health-sorted), the first valid answer cancels the rest,
// and the same query is answered from a 5-minute cache.
const insts = (n: number): ProviderInstance[] =>
  Array.from({ length: n }, (_, i) => ({ url: `https://inst${i + 1}.local`, type: 'invidious' as const }))
const hostOf = (url: string) => decodeURIComponent(url).match(/inst\d+\.local/)?.[0] ?? '?'
const never = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))

const songs = [
  { videoId: 'waveVid0001', title: 'Kesariya', author: 'Arijit Singh', lengthSeconds: 200 },
  { videoId: 'waveVid0002', title: 'Tum Hi Ho', author: 'Arijit Singh', lengthSeconds: 210 },
  { videoId: 'waveVid0003', title: 'Channa Mereya', author: 'Arijit Singh', lengthSeconds: 220 },
]
const ok = (items: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => items } as Response)

beforeEach(() => {
  clearSearchCache()
  clearResolverCache()
  resetInstanceHealth()
  resetSearchInstances()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('raceInstancesInWaves', () => {
  it('first wave answers: only 3 instances are asked, no later wave ever starts', async () => {
    vi.useFakeTimers()
    const asked: string[] = []
    const win = raceInstancesInWaves(insts(9), async (inst) => {
      asked.push(inst.url)
      if (inst.url.endsWith('inst2.local')) return 'hit'
      throw new Error('HTTP 502')
    })
    await expect(win).resolves.toMatchObject({ value: 'hit', instance: { url: 'https://inst2.local' } })
    await vi.advanceTimersByTimeAsync(WAVE_DELAY_MS * 4)
    expect(asked).toEqual(['https://inst1.local', 'https://inst2.local', 'https://inst3.local'])
  })

  it('a silent wave gets the next one after 2.5s; the winner aborts every other in-flight request', async () => {
    vi.useFakeTimers()
    const signals = new Map<string, AbortSignal>()
    const win = raceInstancesInWaves(insts(9), (inst, signal) => {
      signals.set(inst.url, signal)
      return inst.url.endsWith('inst5.local') ? new Promise((r) => setTimeout(() => r('late hit'), 100)) : never(signal)
    })
    await vi.advanceTimersByTimeAsync(WAVE_DELAY_MS - 1)
    expect(signals.size).toBe(3)
    await vi.advanceTimersByTimeAsync(1)
    expect(signals.size).toBe(6)
    await vi.advanceTimersByTimeAsync(100)
    await expect(win).resolves.toMatchObject({ value: 'late hit' })
    const aborted = [...signals].filter(([, s]) => s.aborted).map(([u]) => hostOf(u))
    expect(aborted).toEqual(['inst1.local', 'inst2.local', 'inst3.local', 'inst4.local', 'inst6.local'])
    await vi.advanceTimersByTimeAsync(WAVE_DELAY_MS * 4)
    expect(signals.size).toBe(6) // instances 7-9 never asked
    // Health comes from the waves only: the winner recorded, the cancelled ones not blamed
    const health = getInstanceHealthSnapshot()
    expect(health.find((h) => h.url === 'https://inst5.local')?.consecutiveFailures).toBe(0)
    expect(health.filter((h) => h.consecutiveFailures > 0)).toEqual([])
  })

  it('a wave that fails fast starts the next at once; all failed rejects with every error', async () => {
    let calls = 0
    const run = raceInstancesInWaves(insts(5), async () => {
      calls++
      throw new Error('HTTP 503')
    })
    await expect(run).rejects.toBeInstanceOf(AllInstancesFailedError)
    await expect(run).rejects.toMatchObject({ errors: expect.arrayContaining([{ url: 'https://inst5.local', message: 'HTTP 503' }]) })
    expect(calls).toBe(5)
  })

  it('an external abort cancels in-flight requests and rejects with an AbortError', async () => {
    const outer = new AbortController()
    const signals: AbortSignal[] = []
    const run = raceInstancesInWaves(insts(6), (_inst, s) => (signals.push(s), never(s)), { signal: outer.signal })
    outer.abort()
    await expect(run).rejects.toMatchObject({ name: 'AbortError' })
    expect(signals).toHaveLength(3)
    expect(signals.every((s) => s.aborted)).toBe(true)
  })
})

describe('executeSearch fan-out', () => {
  it('the same query again is a cache hit: 0 fetch calls', async () => {
    setSearchInstances(insts(14))
    const fetchMock = vi.fn((url: string) => (hostOf(url) === 'inst1.local' ? ok(songs) : Promise.reject(new Error('HTTP 502'))))
    vi.stubGlobal('fetch', fetchMock)
    const first = await executeSearch('arijit singh')
    expect(first.results).toHaveLength(3)
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(3) // one wave, not 14
    fetchMock.mockClear()
    const again = await executeSearch('  Arijit Singh ')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(again.results.map((r) => r.youtubeVideoId)).toEqual(first.results.map((r) => r.youtubeVideoId))
    expect(again.fromCache).toBe(true)
  })

  it('every instance failing gives the same error state as before (provider_error, status, failed list)', async () => {
    vi.stubEnv('VITE_YOUTUBE_API_KEY', '')
    setSearchInstances(insts(5))
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 503, json: async () => ({}) } as Response)))
    const res = await executeSearch('kesariya')
    expect(res).toMatchObject({ results: [], provider: 'none', errorType: 'provider_error', lastStatusCode: 503 })
    expect(new Set(res.failedProviders)).toEqual(new Set(insts(5).map((i) => i.url)))
  })
})

describe('resolveOfficialVideo queries', () => {
  const ruaan: Track = { id: 'yt-pZNYseeuV3g', title: 'Ruaan (feat. Arijit Singh) | Tiger 3', artist: 'Arijit Singh - Topic', duration: 258, sourceType: 'youtube', youtubeVideoId: 'pZNYseeuV3g', createdAt: 0 }
  const fullLength = { videoId: 'YRFfull0256', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif', author: 'YRF', authorVerified: true, lengthSeconds: 256 }
  const filmCut = { ...fullLength, videoId: 'YRFruaan187', lengthSeconds: 187 }
  const queriesOf = (m: ReturnType<typeof vi.fn>) => new Set(m.mock.calls.map(([u]) => new URL(decodeURIComponent(String(u)).replace(/^.*target=/, '')).searchParams.get('q')))

  it('stops after the first query when it already has a candidate that passes every gate', async () => {
    setSearchInstances(insts(3))
    const fetchMock = vi.fn(() => ok([fullLength]))
    vi.stubGlobal('fetch', fetchMock)
    expect(await resolveOfficialVideo(ruaan)).toMatchObject({ videoId: 'YRFfull0256' })
    expect([...queriesOf(fetchMock)]).toEqual([expect.stringContaining('official video')])
  })

  it('only a film cut: every query is asked (cut kept), and a re-resolve is served from the query cache', async () => {
    setSearchInstances(insts(3))
    const fetchMock = vi.fn(() => ok([filmCut]))
    vi.stubGlobal('fetch', fetchMock)
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(queriesOf(fetchMock).size).toBeGreaterThanOrEqual(2)
    fetchMock.mockClear()
    resetOverrideToAuto(ruaan) // forget the verdict, not the query answers
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
