import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Track } from '../types'
import { useLibraryStore } from '../stores/libraryStore'
import { useQueueStore } from '../stores/queueStore'
import { toTrackSnapshot } from '../stores/libraryTypes'

const search = vi.hoisted(() => ({ run: vi.fn() }))
vi.mock('../services/search/searchService', () => ({ executeSearch: search.run }))

import { MOODS, MOOD_MIX_SIZE, buildMoodMix, moodQueries, type MoodId } from '../services/reco/moodMix'

const vid = (n: number) => `vid${String(n).padStart(8, '0')}`
const t = (n: number, artist: string, title = `Song ${n}`): Track => ({
  id: `yt-${vid(n)}`, title, artist, duration: 200, sourceType: 'youtube', youtubeVideoId: vid(n), createdAt: 0,
})
const mood = (id: MoodId) => MOODS.find((m) => m.id === id)!
const heard = (track: Track, minutesAgo: number) => ({ track: toTrackSnapshot(track), playedAt: Date.now() - minutesAgo * 60_000 })
const answer = (byQuery: Record<string, Track[] | Error>) =>
  search.run.mockImplementation(async (q: string) => {
    const r = byQuery[q]
    if (r instanceof Error) throw r
    return { results: r ?? [], provider: 'test', failedProviders: [] }
  })

beforeEach(() => {
  localStorage.clear()
  search.run.mockReset()
  useLibraryStore.setState({ history: [], likedTracks: [] })
  useQueueStore.setState({ queue: [], originalQueue: [], currentIndex: -1 })
})

describe('mood mix searches', () => {
  it('one search per top artist with the mood word; labels and a second channel of one artist are left out', () => {
    const artists = ['Arijit Singh - Topic', 'T-Series', 'Arijit Singh', 'Shreya Ghoshal', 'Pritam', 'Atif Aslam']
    expect(moodQueries(mood('sad'), artists)).toEqual(['Arijit Singh sad songs', 'Shreya Ghoshal sad songs', 'Pritam sad songs'])
  })

  it('with fewer than two artists (new user) the mood alone is searched too', () => {
    expect(moodQueries(mood('focus'), [])).toEqual(['lofi songs'])
    expect(moodQueries(mood('party'), ['Badshah', 'Zee Music Company'])).toEqual(['Badshah party songs', 'party songs'])
  })
})

describe('buildMoodMix', () => {
  it('ranks the search answers like the Radio: no song from the last 2 hours, no compilations; queued songs may come', async () => {
    const recent = t(2, 'Arijit Singh', 'Tum Hi Ho')
    useLibraryStore.setState({ history: [heard(recent, 10), heard(t(6, 'Shreya Ghoshal', 'Old One'), 3 * 24 * 60)] })
    useQueueStore.setState({ queue: [t(4, 'Shreya Ghoshal', 'Agar Tum Mil Jao')], currentIndex: 0 })
    answer({
      'Arijit Singh sad songs': [t(1, 'Arijit Singh', 'Channa Mereya'), recent, t(3, 'Arijit Singh', 'Best Sad Songs Playlist')],
      'Shreya Ghoshal sad songs': [t(4, 'Shreya Ghoshal', 'Agar Tum Mil Jao'), t(5, 'Shreya Ghoshal', 'Teri Ore')],
    })
    const mix = await buildMoodMix('sad')
    expect(search.run.mock.calls.map((c) => c[0])).toEqual(['Arijit Singh sad songs', 'Shreya Ghoshal sad songs'])
    expect(mix.map((x) => x.id).sort()).toEqual([t(1, '').id, t(4, '').id, t(5, '').id].sort())
  })

  it('one failed search does not stop the mix; titles that fit the mood move up', async () => {
    useLibraryStore.setState({ history: [heard(t(9, 'Badshah', 'Old Hit'), 5 * 24 * 60)] })
    answer({
      'Badshah sad songs': new Error('no instance answered'),
      'sad songs': [t(10, 'Band A', 'Plain Song'), t(11, 'Band B', 'Sad Song')],
    })
    expect((await buildMoodMix('sad')).map((x) => x.title)).toEqual(['Sad Song', 'Plain Song'])
  })

  it('keeps to the mix size, and an empty list when every search failed', async () => {
    answer({ 'party songs': Array.from({ length: 20 }, (_, i) => t(20 + i, `Singer ${i}`, `Track ${i}`)) })
    expect(await buildMoodMix('party')).toHaveLength(MOOD_MIX_SIZE)
    answer({ 'chill songs': new Error('offline') })
    expect(await buildMoodMix('chill')).toEqual([])
  })
})
