import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  resolveOfficialVideo,
  clearResolverCache,
  checkDurationGate,
  evaluateCandidate,
  cleanTrackTitle,
  resetOverrideToAuto,
} from '../services/playback/videoResolver'
import { setSearchInstances, resetSearchInstances } from '../services/search'
import type { Track } from '../types'

const CACHE_KEY = 'again-gain-video-resolver-cache'

// The Topic (static art, full-length) upload a search result plays when no official video passes the gates.
const ruaan: Track = {
  id: 'yt-pZNYseeuV3g',
  title: 'Ruaan (feat. Arijit Singh) | Tiger 3',
  artist: 'Arijit Singh - Topic',
  duration: 258,
  sourceType: 'youtube',
  youtubeVideoId: 'pZNYseeuV3g',
  createdAt: 0,
}

// Candidates as the search instances returned them for Ruaan (round 6 diagnostics), invidious shape.
const yrfFilmCut = { videoId: 'YRFruaan187', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif | Pritam, Arijit Singh, Irshad Kamil', author: 'YRF', authorVerified: true, lengthSeconds: 187 }
const ruaanResults = [
  yrfFilmCut,
  { videoId: 'YRFlyric258', title: 'Ruaan Song | Lyrical | Tiger 3 | Salman Khan, Katrina Kaif', author: 'YRF', authorVerified: true, lengthSeconds: 258 },
  { videoId: 'AudioUp0258', title: 'Ruaan - Full Audio | Arijit Singh | Pritam', author: 'Arijit Singh Music', lengthSeconds: 258 },
  { videoId: 'Reupload190', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif | Pritam', author: 'Synux', lengthSeconds: 190 },
  { videoId: 'FakeYRF0272', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif | Pritam', author: 'Y R F 🎵', lengthSeconds: 272 },
]
// A full-length label upload (hypothetical) that passes every gate: used where a lookup must find a video.
const fullLength = { videoId: 'YRFfull0256', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif', author: 'YRF', authorVerified: true, lengthSeconds: 256 }

const okJson = (items: unknown[]) => vi.fn().mockResolvedValue({ ok: true, json: async () => items })
const asCandidate = (c: typeof fullLength) => ({ videoId: c.videoId, title: c.title, channel: c.author, duration: c.lengthSeconds, channelVerified: c.authorVerified })

describe('videoResolver: full-length gate, retryable no-video verdicts (round 7)', () => {
  beforeEach(() => {
    clearResolverCache()
    resetSearchInstances()
    setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('label "Full Song" 187s vs audio 258s is REJECTED by the duration gate (0.9x-1.3x): Ruaan stays on its Topic audio', async () => {
    expect(checkDurationGate(258, 187)).toEqual({ pass: false, reason: 'Duration Gate failed: duration 187s outside [232s, 336s]' })
    const verdict = evaluateCandidate(asCandidate(yrfFilmCut), ruaan, cleanTrackTitle(ruaan.title))
    expect(verdict.pass).toBe(false)
    expect(verdict.rejectReason).toBe('Duration Gate failed: duration 187s outside [232s, 336s]')

    vi.stubGlobal('fetch', okJson(ruaanResults))
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
  })

  it('"Full Song" adds +20 only to a candidate that passes the gates', () => {
    const cleanTitle = cleanTrackTitle(ruaan.title)
    const full = evaluateCandidate(asCandidate(fullLength), ruaan, cleanTitle)
    const plain = evaluateCandidate(asCandidate({ ...fullLength, title: 'Ruaan | Tiger 3 | Salman Khan, Katrina Kaif' }), ruaan, cleanTitle)
    expect(full.pass).toBe(true)
    expect(plain.pass).toBe(true)
    expect(full.score).toBeGreaterThan(plain.score)
    expect(evaluateCandidate(asCandidate(yrfFilmCut), ruaan, cleanTitle).score).toBe(-100)
  })

  it('a failed or empty lookup is not cached: the next play resolves again', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    vi.stubGlobal('fetch', okJson([]))
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(window.localStorage.getItem(CACHE_KEY) ?? '').not.toContain(ruaan.id)

    const fetchOk = okJson([fullLength])
    vi.stubGlobal('fetch', fetchOk)
    expect((await resolveOfficialVideo(ruaan))?.videoId).toBe('YRFfull0256')
    expect(fetchOk).toHaveBeenCalled()
  })

  it('"no official video" (results came, all rejected) is cached for 6h; legacy timestamp-less "none" is resolved again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-25T10:00:00Z'))
    const rejectAll = okJson(ruaanResults)
    vi.stubGlobal('fetch', rejectAll)
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    const calls = rejectAll.mock.calls.length
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(rejectAll.mock.calls.length).toBe(calls) // cached
    // Round 10: the YRF film cut is kept with the verdict, for the chip's "Video dekho" (officialVideoCut.test.tsx).
    expect(JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? '{}')[ruaan.id]).toEqual({
      none: Date.now(),
      cut: { videoId: 'YRFruaan187', title: yrfFilmCut.title, channel: 'YRF', duration: 187 },
    })

    vi.setSystemTime(new Date('2026-11-25T16:00:01Z')) // 6h later
    vi.stubGlobal('fetch', okJson([fullLength]))
    expect((await resolveOfficialVideo(ruaan))?.videoId).toBe('YRFfull0256')

    clearResolverCache()
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ [ruaan.id]: 'none' }))
    expect((await resolveOfficialVideo(ruaan))?.videoId).toBe('YRFfull0256')
  })

  it('reset to auto forgets the cached choice instead of forcing audio', async () => {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ [ruaan.id]: { none: Date.now(), cut: null } }))
    vi.stubGlobal('fetch', okJson([fullLength]))
    expect(await resolveOfficialVideo(ruaan)).toBeNull() // fresh "no video" verdict
    resetOverrideToAuto(ruaan)
    expect((await resolveOfficialVideo(ruaan))?.videoId).toBe('YRFfull0256')
  })
})
