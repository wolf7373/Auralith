import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { Track } from '../types'
import type { HistoryItem, TrackSnapshot } from '../stores/libraryTypes'
import { artistKey, isLabelChannel, titleKey } from '../services/reco/artistKey'
import {
  SIGNALS_STORAGE_KEY,
  artistStats,
  classifyListen,
  loadListenEvents,
  recordListen,
  rejectedTrackIds,
  type ListenEvent,
} from '../services/reco/listenSignals'
import { daypartBias, getDaypart } from '../services/reco/daypart'
import { filterCandidates, mmrSelect, rankCandidates, scoreCandidate, type Candidate, type RankContext } from '../services/reco/rank'
import { fetchRelatedTracks, historyCandidates } from '../services/reco/candidates'
import { resetSearchInstances, setSearchInstances } from '../services/search/instances'
import {
  WEEKLY_MIX_STORAGE_KEY,
  interleaveMix,
  isoWeekKey,
  loadWeeklyMix,
  pickMixSeeds,
  saveWeeklyMix,
} from '../services/reco/weeklyMix'

const vid = (n: number) => `vid${String(n).padStart(8, '0')}`
const t = (n: number, artist: string, title = `Song ${n}`, duration = 200): Track => ({
  id: `yt-${vid(n)}`, title, artist, duration, sourceType: 'youtube', youtubeVideoId: vid(n), createdAt: 0,
})
const snap = (tr: Track): TrackSnapshot => ({
  id: tr.id, title: tr.title, artist: tr.artist, duration: tr.duration, youtubeVideoId: tr.youtubeVideoId,
  source: 'youtube', createdAt: 0, updatedAt: 0,
})
const ev = (id: string, artist: string, outcome: ListenEvent['outcome']): ListenEvent => ({ id, artist, outcome, at: 0 })
const ctx = (over: Partial<RankContext> = {}): RankContext => ({
  excludeIds: new Set(), excludeTitleKeys: new Set(), recentArtistKeys: [], stats: new Map(),
  likedArtistCounts: new Map(), daypart: getDaypart(new Date(2026, 11, 1, 10)), ...over,
})
const cand = (track: Track, source: Candidate['source'] = 'related', rank = 0): Candidate => ({ track, source, rank })

beforeEach(() => localStorage.clear())

describe('listening signals', () => {
  it('stream at 30s / half a short song / natural end, skip under 10s, partial between', () => {
    expect(classifyListen(31, 240, false)).toBe('stream')
    expect(classifyListen(25, 40, false)).toBe('stream')
    expect(classifyListen(3, 240, true)).toBe('stream')
    expect(classifyListen(4, 240, false)).toBe('skip')
    expect(classifyListen(15, 240, false)).toBe('partial')
  })

  it('stores events under its own new key and keeps the last 500', () => {
    for (let i = 0; i < 505; i++) recordListen(ev(`id${i}`, 'A', 'stream'))
    const events = loadListenEvents()
    expect(events).toHaveLength(500)
    expect(events[0]!.id).toBe('id5')
    expect(localStorage.getItem(SIGNALS_STORAGE_KEY)).toContain('id504')
  })

  it('ignores broken storage', () => {
    localStorage.setItem(SIGNALS_STORAGE_KEY, '{not json')
    expect(loadListenEvents()).toEqual([])
  })

  it('counts per artist, leaves label channels out, and rejects songs skipped twice and never streamed', () => {
    const events = [
      ev('a', 'Arijit Singh - Topic', 'stream'), ev('b', 'Arijit Singh', 'skip'), ev('c', 'T-Series', 'stream'),
      ev('x', 'B', 'skip'), ev('x', 'B', 'skip'), ev('y', 'B', 'skip'), ev('z', 'B', 'skip'), ev('z', 'B', 'skip'), ev('z', 'B', 'stream'),
    ]
    const stats = artistStats(events)
    expect(stats.get('arijit singh')).toEqual({ streams: 1, partials: 0, skips: 1 })
    expect(stats.has('t series')).toBe(false)
    expect([...rejectedTrackIds(events)]).toEqual(['x'])
  })
})

describe('artist and title keys', () => {
  it('treats Indian labels and empty channels as non-artists', () => {
    for (const label of ['T-Series', 'Sony Music India', 'Zee Music Company', 'YRF', 'Saregama Music', 'Unknown Artist', '']) {
      expect(isLabelChannel(label)).toBe(true)
    }
    expect(isLabelChannel('Arijit Singh')).toBe(false)
    expect(artistKey('Arijit Singh - Topic')).toBe(artistKey('Arijit Singh'))
  })

  it('gives two uploads of one song the same title key, without taking "Artist - Song" apart', () => {
    expect(titleKey('Kesariya (Official Video) | Brahmastra')).toBe(titleKey('Kesariya - Lyrical | Brahmastra'))
    expect(titleKey('Arijit Singh - Kesariya')).not.toBe('arijit singh')
  })
})

describe('filter (stage 2)', () => {
  it('drops excluded ids, repeats by title, compilations, wrong lengths and duplicates', () => {
    const kept = filterCandidates(
      [
        cand(t(1, 'A', 'Heard Song')),
        cand(t(2, 'B', 'Queued Song (Official Video)')),
        cand(t(3, 'C', 'Top 10 Songs Jukebox')),
        cand(t(4, 'D', 'Short clip', 40)),
        cand(t(5, 'E', 'Ten hour loop', 3600)),
        cand(t(8, 'H', 'Loop Tour 2026 Setlist')),
        cand(t(9, 'I', 'Learn Spanish Through Funk, Rhymes & Music')),
        cand(t(10, 'J', 'Lofi radio', 0)),
        cand(t(13, 'Tribute Kings', 'Uptown Funk Originally Performed by Mark Ronson (Karaoke)')),
        cand(t(6, 'F', 'Fine Song')),
        cand(t(6, 'F', 'Fine Song'), 'artist'),
        cand(t(7, 'G', 'Fine Song | Lyrical')),
      ],
      ctx({ excludeIds: new Set([`yt-${vid(1)}`]), excludeTitleKeys: new Set([titleKey('Queued Song')]) })
    )
    expect(kept.map((c) => c.track.title)).toEqual(['Fine Song'])
    // A history song without a stored length is kept; "Learn to Fly" is a song, not a lesson.
    const more = filterCandidates([cand(t(11, 'K', 'Old Song', 0), 'history'), cand(t(12, 'Foo Fighters', 'Learn to Fly'))], ctx())
    expect(more).toHaveLength(2)
  })

  it('artist cooldown: after two songs in a row by one artist a third waits; labels never count', () => {
    const c = ctx({ recentArtistKeys: ['x', artistKey('Arijit Singh'), artistKey('Arijit Singh')] })
    const kept = filterCandidates([cand(t(1, 'Arijit Singh')), cand(t(2, 'Shreya Ghoshal')), cand(t(3, 'T-Series'))], c)
    expect(kept.map((k) => k.track.artist)).toEqual(['Shreya Ghoshal', 'T-Series'])
    const once = filterCandidates([cand(t(1, 'Arijit Singh'))], ctx({ recentArtistKeys: ['x', artistKey('Arijit Singh')] }))
    expect(once).toHaveLength(1)
  })
})

describe('score (stage 3)', () => {
  it('a skipped artist ranks below a streamed one; a liked artist ranks higher', () => {
    const stats = new Map([
      ['skipper', { streams: 0, partials: 0, skips: 6 }],
      ['keeper', { streams: 6, partials: 0, skips: 0 }],
    ])
    const c = ctx({ stats, likedArtistCounts: new Map([['loved', 5]]) })
    const skipped = scoreCandidate(cand(t(1, 'Skipper')), c)
    const streamed = scoreCandidate(cand(t(2, 'Keeper')), c)
    const neutral = scoreCandidate(cand(t(3, 'Someone')), c)
    const liked = scoreCandidate(cand(t(4, 'Loved')), c)
    expect(streamed).toBeGreaterThan(neutral)
    expect(neutral).toBeGreaterThan(skipped)
    expect(liked).toBeGreaterThan(neutral)
  })

  it('related ranks above artist search above history; earlier in the list ranks higher', () => {
    const c = ctx()
    expect(scoreCandidate(cand(t(1, 'A'), 'related'), c)).toBeGreaterThan(scoreCandidate(cand(t(1, 'A'), 'artist'), c))
    expect(scoreCandidate(cand(t(1, 'A'), 'artist'), c)).toBeGreaterThan(scoreCandidate(cand(t(1, 'A'), 'history'), c))
    expect(scoreCandidate(cand(t(1, 'A'), 'related', 0), c)).toBeGreaterThan(scoreCandidate(cand(t(1, 'A'), 'related', 5), c))
  })

  it('daypart nudges by title only: calm late at night, loud in the evening', () => {
    const night = getDaypart(new Date(2026, 11, 1, 1))
    const evening = getDaypart(new Date(2026, 11, 1, 18))
    expect(night.id).toBe('late-night')
    expect(daypartBias('Tum Hi Ho (Slowed + Reverb)', night)).toBeGreaterThan(0)
    expect(daypartBias('Party Remix', night)).toBeLessThan(0)
    expect(daypartBias('Party Remix', evening)).toBeGreaterThan(0)
    expect(daypartBias('Plain Song', evening)).toBe(0)
  })

  it('daypart boundaries and greetings', () => {
    const at = (h: number) => getDaypart(new Date(2026, 11, 1, h, 30))
    expect([5, 6, 9, 12, 13, 17, 20, 23].map((h) => at(h).id)).toEqual([
      'late-night', 'morning', 'focus', 'focus', 'afternoon', 'evening', 'chill', 'late-night',
    ])
    expect(at(12).greeting).toBe('Good afternoon')
    expect(at(5).greeting).toBe('Good morning')
    expect(at(23).greeting).toBe('Late night')
  })
})

describe('MMR re-rank (stage 4)', () => {
  it('spreads artists: with λ=0.7 a different artist beats a slightly better song by the same artist', () => {
    const scored = [
      { track: t(1, 'A', 'Alpha Love'), score: 1 },
      { track: t(2, 'A', 'Alpha Love Two'), score: 0.95 },
      { track: t(3, 'B', 'Beta Night'), score: 0.85 },
      { track: t(4, 'C', 'Gamma Rain'), score: 0 }, // scores are scaled over the whole pool
    ]
    expect(mmrSelect(scored, 2).map((x) => x.artist)).toEqual(['A', 'B'])
    expect(mmrSelect(scored, 2, 1).map((x) => x.artist)).toEqual(['A', 'A'])
    expect(mmrSelect([], 3)).toEqual([])
  })

  it('rankCandidates returns at most `count` tracks, filtered first', () => {
    const list = [1, 2, 3, 4, 5, 6].map((n) => cand(t(n, `Artist ${n}`), 'related', n))
    const out = rankCandidates(list, ctx({ excludeIds: new Set([`yt-${vid(1)}`]) }), 3)
    expect(out).toHaveLength(3)
    expect(out.some((x) => x.id === `yt-${vid(1)}`)).toBe(false)
  })
})

describe('candidates (stage 1)', () => {
  afterEach(() => {
    resetSearchInstances()
    vi.unstubAllGlobals()
  })

  it('maps Invidious recommendedVideos and keeps only music-like results; falls through to the next instance', async () => {
    setSearchInstances([
      { url: 'https://down.example', type: 'invidious' },
      { url: 'https://inv.example/', type: 'invidious' },
    ])
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith('https://down.example')) return new Response('nope', { status: 500 })
      return new Response(
        JSON.stringify({
          recommendedVideos: [
            { videoId: vid(1), title: 'Good Song', author: 'Singer - Topic', lengthSeconds: 210 },
            { videoId: vid(2), title: 'Too short', author: 'X', lengthSeconds: 30 },
            { videoId: 'bad', title: 'Bad id', author: 'X', lengthSeconds: 200 },
          ],
        }),
        { status: 200 }
      )
    })
    vi.stubGlobal('fetch', fetchMock)
    const tracks = await fetchRelatedTracks(vid(9))
    expect(fetchMock.mock.calls[1]![0]).toBe(`https://inv.example/api/v1/videos/${vid(9)}?fields=recommendedVideos`)
    expect(tracks.map((x) => [x.id, x.artist])).toEqual([[`yt-${vid(1)}`, 'Singer']])
  })

  it('maps Piped relatedStreams (streams only, id from the url)', async () => {
    setSearchInstances([{ url: 'https://piped.example', type: 'piped' }])
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      relatedStreams: [
        { url: `/watch?v=${vid(3)}`, title: 'Piped Song', uploaderName: 'Band', duration: 180, type: 'stream' },
        { url: '/playlist?list=PL1', title: 'A playlist', uploaderName: 'Band', duration: 180, type: 'playlist' },
      ],
    }), { status: 200 })))
    const tracks = await fetchRelatedTracks(vid(9))
    expect(tracks.map((x) => x.youtubeVideoId ?? x.audioVideoId)).toEqual([vid(3)])
  })

  it('returns nothing when no instance answers', async () => {
    setSearchInstances([{ url: 'https://down.example', type: 'invidious' }])
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await fetchRelatedTracks(vid(9))).toEqual([])
  })

  it('history candidates: songs around the seed, then liked songs by the seed artist', () => {
    const seed = t(5, 'Arijit Singh')
    const history: HistoryItem[] = [t(4, 'X'), seed, t(6, 'Y')].map((tr) => ({ track: snap(tr), playedAt: 0 }))
    const liked = [snap(t(7, 'Arijit Singh')), snap(t(8, 'Other'))]
    expect(historyCandidates(seed, history, liked).map((x) => x.id)).toEqual([t(4, 'X').id, t(6, 'Y').id, t(7, 'A').id])
  })
})

describe('weekly mix', () => {
  it('ISO week keys (Monday start, year edges)', () => {
    expect(isoWeekKey(new Date(2026, 11, 1))).toBe('2026-W49')
    expect(isoWeekKey(new Date(2026, 10, 30))).toBe('2026-W49')
    expect(isoWeekKey(new Date(2026, 10, 29))).toBe('2026-W48')
    expect(isoWeekKey(new Date(2021, 0, 3))).toBe('2020-W53')
  })

  it('seeds from top artists (no labels, no mostly-skipped artists), then fills with recent songs', () => {
    const history: HistoryItem[] = [t(1, 'T-Series'), t(2, 'Arijit Singh'), t(3, 'Skipped Guy'), t(4, 'Arijit Singh'), t(5, 'Shreya')]
      .map((tr) => ({ track: snap(tr), playedAt: 0 }))
    const events = [ev('s', 'Skipped Guy', 'skip'), ev('s', 'Skipped Guy', 'skip'), ev('a', 'Arijit Singh', 'stream')]
    const seeds = pickMixSeeds(history, events, [snap(t(9, 'Shreya'))], 3)
    expect(seeds.map((s) => s.artist)).toEqual(['Shreya', 'Arijit Singh', 'T-Series'])
  })

  it('interleaves per-seed lists, no duplicates, at most 3 songs per artist', () => {
    const a = [1, 2, 3, 4, 5].map((n) => t(n, 'A', `A song ${n}`))
    const b = [6, 7].map((n) => t(n, 'B', `B song ${n}`))
    const mix = interleaveMix([a, [...b, a[0]!]], 20)
    expect(mix.map((x) => x.artist)).toEqual(['A', 'B', 'A', 'B', 'A'])
  })

  it('caches per week under its own key', () => {
    const tracks = [t(1, 'A'), t(2, 'B')]
    saveWeeklyMix('2026-W49', tracks)
    expect(localStorage.getItem(WEEKLY_MIX_STORAGE_KEY)).toContain('2026-W49')
    expect(loadWeeklyMix('2026-W49')!.map((x) => x.id)).toEqual(tracks.map((x) => x.id))
    expect(loadWeeklyMix('2026-W50')).toBeNull()
  })
})
