import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { Track } from '../types'
import type { HistoryItem, TrackSnapshot } from '../stores/libraryTypes'
import { artistKey, isLabelChannel, titleKey, trackIdForms } from '../services/reco/artistKey'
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
import {
  filterCandidates,
  mmrSelect,
  rankCandidates,
  scoreCandidate,
  streakKeyOf,
  type Candidate,
  type RankContext,
} from '../services/reco/rank'
import { fetchRelatedTracks, historyCandidates } from '../services/reco/candidates'
import { buildRankContext } from '../services/reco/radio'
import { resetSearchInstances, setSearchInstances } from '../services/search/instances'
import { recordInstanceFailure } from '../services/search/instanceHealth'
import { useLibraryStore } from '../stores/libraryStore'
import { useQueueStore } from '../stores/queueStore'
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

  it('drops the channel name from "Artist - Song" / "Song - Artist", and slowed / lo-fi tags', () => {
    const plain = titleKey('Kesariya (Official Video)', 'Pritam - Topic')
    expect(plain).toBe('kesariya')
    expect(titleKey('Arijit Singh - Kesariya', 'Arijit Singh')).toBe(plain)
    expect(titleKey('Kesariya - Arijit Singh', 'Arijit Singh - Topic')).toBe(plain)
    expect(titleKey('Kesariya Slowed Reverb | Arijit Singh')).toBe(plain)
    expect(titleKey('Kesariya (Lo-Fi) 8D')).toBe(plain)
    // A label is not the singer: its "Singer - Song" titles stay whole.
    expect(titleKey('Pritam - Kesariya', 'T-Series')).toBe('pritam kesariya')
    expect(artistKey('ArijitSinghVEVO')).toBe('arijitsingh')
  })

  it("a re-upload on another channel matches the singer's own upload when the singer is known", () => {
    const official = titleKey('Ed Sheeran - Supermarket Flowers [Official Audio]', 'Ed Sheeran')
    expect(official).toBe('supermarket flowers')
    const reupload = 'Ed Sheeran - Supermarket Flowers | Top Songs | Lyrics'
    expect(titleKey(reupload, 'Top Songs')).toBe('ed sheeran supermarket flowers') // nobody known: kept whole
    expect(titleKey(reupload, 'Top Songs', new Set(['ed sheeran']))).toBe(official)
    // Both sides known (a duet title): kept whole.
    expect(titleKey('Pritam - Arijit Singh', 'Lyrics Hub', new Set(['pritam', 'arijit singh']))).toBe('pritam arijit singh')
    // A generic other side is not the song name.
    const known = new Set(['arijit singh', 'atif aslam'])
    expect(titleKey('Arijit Singh - Unplugged', 'Mix Hub', known)).not.toBe(titleKey('Atif Aslam - Unplugged', 'Mix Hub', known))
    expect(titleKey('Badshah - Interview', 'Badshah')).toBe('badshah interview')
  })

  it('knows every id one upload goes by (video ids, yt- ids, quick-play ids)', () => {
    const v = vid(7)
    expect(trackIdForms({ id: `yt-${v}-1733000000000` })).toEqual([`yt-${v}-1733000000000`, v, `yt-${v}`])
    expect(trackIdForms({ id: 'spotify:abc', youtubeVideoId: v })).toEqual(['spotify:abc', v, `yt-${v}`])
    expect(trackIdForms({ id: `yt-${v}`, youtubeVideoId: vid(8), audioVideoId: v })).toEqual(
      [`yt-${v}`, vid(8), `yt-${vid(8)}`, v, `yt-${v}`]
    )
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
      ctx({ excludeIds: new Set([vid(1)]), excludeTitleKeys: new Set([titleKey('Queued Song')]) })
    )
    expect(kept.map((c) => c.track.title)).toEqual(['Fine Song'])
    // A history song without a stored length is kept; "Learn to Fly" is a song, not a lesson.
    const more = filterCandidates([cand(t(11, 'K', 'Old Song', 0), 'history'), cand(t(12, 'Foo Fighters', 'Learn to Fly'))], ctx())
    expect(more).toHaveLength(2)
  })

  it('drops a lyrics-channel re-upload of a song whose singer has an upload in the same batch', () => {
    const kept = filterCandidates(
      [
        cand(t(1, 'Ed Sheeran', 'Ed Sheeran - Supermarket Flowers [Official Audio]')),
        cand(t(2, 'Top Songs', 'Ed Sheeran - Supermarket Flowers | Top Songs | Lyrics')),
        cand(t(3, 'Top Songs', 'Calvin Harris - Summer | Top Songs | Lyrics')),
      ],
      ctx()
    )
    expect(kept.map((c) => c.track.youtubeVideoId)).toEqual([vid(1), vid(3)])
  })

  it('a re-upload heard earlier stays out even when this batch knows the singer and the history did not', () => {
    useLibraryStore.setState({
      history: [{ track: snap(t(1, 'LyricsHub', 'Ed Sheeran - Supermarket Flowers | Lyrics')), playedAt: Date.now() }],
      likedTracks: [],
    })
    const c = buildRankContext(null, { count: 5, ignoreRecentArtists: true })
    const kept = filterCandidates(
      [
        cand(t(2, 'Ed Sheeran', 'Supermarket Flowers [Official Audio]')),
        cand(t(3, '7clouds', 'Ed Sheeran - Supermarket Flowers (Lyrics)')),
        cand(t(4, 'Ed Sheeran', 'Perfect')),
      ],
      c
    )
    // The official upload is the same song too (its key meets the heard re-upload's "known singer" key).
    expect(kept.map((x) => x.track.youtubeVideoId)).toEqual([vid(4)])
    useLibraryStore.setState({ history: [], likedTracks: [] })
  })

  it('keeps songs whose names only look like compilations; drops lessons and mixes', () => {
    const titles = ['Best Of You', 'Back To Back', 'Nonstop', 'Jukebox Hero', 'Little Mix - Shout Out to My Ex', 'Kesariya Remix']
    const kept = filterCandidates(titles.map((title, i) => cand(t(20 + i, `Band ${i}`, title))), ctx())
    expect(kept.map((c) => c.track.title)).toEqual(titles)
    const noise = ['Guitar Lessons for Beginners', 'How To Play Wonderwall', 'Tum Hi Ho Chords', 'Bollywood Party Mix']
    expect(filterCandidates(noise.map((title, i) => cand(t(40 + i, `Band ${i}`, title))), ctx())).toEqual([])
  })
})

describe('artist cooldown (in play order)', () => {
  const A = 'Arijit Singh'
  const byScore = (tracks: Track[]) => tracks.map((track, i) => ({ track, score: 10 - i }))

  it('after two songs in a row by one artist (just played or picked) a third waits; labels never count', () => {
    const pool = byScore([t(1, A, 'One'), t(2, A, 'Two'), t(3, 'Shreya Ghoshal', 'Three'), t(4, 'T-Series', 'Four'),
      t(5, 'T-Series', 'Five'), t(6, 'T-Series', 'Six')])
    const out = mmrSelect(pool, 6, 1, [streakKeyOf(A), streakKeyOf(A)])
    expect(out.map((x) => x.artist)).toEqual(['Shreya Ghoshal', A, A, 'T-Series', 'T-Series', 'T-Series'])
  })

  it('inside one batch too; stops early when only that artist is left', () => {
    const pool = byScore([t(1, A, 'One'), t(2, A, 'Two'), t(3, A, 'Three'), t(4, 'B', 'Four')])
    expect(mmrSelect(pool, 4, 1).map((x) => x.title)).toEqual(['One', 'Two', 'Four', 'Three'])
    expect(mmrSelect(byScore([t(1, A, 'One'), t(2, A, 'Two'), t(3, A, 'Three')]), 3, 1)).toHaveLength(2)
  })

  it('Radio context: the streak counts the songs still queued after the current one; ids in every form', () => {
    const q = [t(1, 'A1'), t(2, 'B1'), t(3, 'C1'), t(4, 'C1')]
    useQueueStore.setState({ queue: q, currentIndex: 1 })
    const quick = { ...snap(t(9, 'Old')), id: `yt-${vid(9)}-1733000000000` }
    useLibraryStore.setState({
      history: [{ track: quick, playedAt: Date.now() }],
      likedTracks: [{ ...snap(t(10, 'Gone')), deletedAt: 1 }, snap(t(11, 'Kept'))],
    })
    const c = buildRankContext(q[1]!, { count: 5 })
    expect(c.recentArtistKeys.slice(-3)).toEqual(['b1', 'c1', 'c1'])
    expect(c.excludeIds.has(vid(9))).toBe(true)
    expect(c.likedArtistCounts.has('gone')).toBe(false)
    expect(c.likedArtistCounts.get('kept')).toBe(1)
    const out = rankCandidates(
      [cand(t(20, 'C1', 'More C')), cand(t(21, 'D1', 'A D song'), 'related', 3), cand(t(9, 'Old'))],
      c,
      2
    )
    expect(out.map((x) => x.artist)).toEqual(['D1', 'C1'])
    useQueueStore.setState({ queue: [], currentIndex: -1 })
    useLibraryStore.setState({ history: [], likedTracks: [] })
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

  it('skips an instance the search has marked down (health order)', async () => {
    setSearchInstances([
      { url: 'https://tripped.example', type: 'invidious' },
      { url: 'https://ok.example', type: 'invidious' },
    ])
    recordInstanceFailure('https://tripped.example')
    recordInstanceFailure('https://tripped.example')
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify({
      recommendedVideos: [{ videoId: vid(1), title: 'Good Song', author: 'Singer', lengthSeconds: 210 }],
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await fetchRelatedTracks(vid(9))).toHaveLength(1)
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([`https://ok.example/api/v1/videos/${vid(9)}?fields=recommendedVideos`])
  })

  it('returns nothing when no instance answers', async () => {
    setSearchInstances([{ url: 'https://down.example', type: 'invidious' }])
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await fetchRelatedTracks(vid(9))).toEqual([])
  })

  it('history candidates: songs around the seed, then liked songs by the seed artist', () => {
    const seed = t(5, 'Arijit Singh')
    const history: HistoryItem[] = [t(4, 'X'), seed, t(6, 'Y')].map((tr) => ({ track: snap(tr), playedAt: 0 }))
    const liked = [snap(t(7, 'Arijit Singh')), snap(t(8, 'Other')), { ...snap(t(12, 'Arijit Singh')), deletedAt: 1 }]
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
