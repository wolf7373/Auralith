import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  parseLinkUrl,
  filterAndDedupeResults,
  executeSearch,
  clearSearchCache,
  setSearchInstances,
  resetSearchInstances,
  getSearchHistory,
  addSearchHistory,
  clearSearchHistory,
  normalizeQuery,
  computeRelevanceScore,
  rerankByRelevance,
  fetchSearchSuggestions,
} from '../services/search'
import { isAllowedProxyTarget } from '../services/search/proxyAllowlist'
import { useQueueStore } from '../stores/queueStore'
import { usePlayerStore } from '../stores/playerStore'
import { useSettingsStore } from '../stores/settingsStore'
import { parseHash } from '../utils/hashRouter'
import {
  resolveOfficialVideo,
  clearResolverCache,
  scoreCandidate,
  evaluateCandidate,
  checkVersionGuard,
  checkArtistGate,
  checkTrustGate,
  enrichCandidateChannel,
  cleanTrackTitle,
} from '../services/playback/videoResolver'
import { cleanArtistName } from '../utils/cleanArtist'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import {
  adapterRegistry,
  type PlaybackAdapter,
  type PlaybackAdapterEvents,
} from '../adapters/types'
import { SearchView } from '../components/views/SearchView'
import type { Track } from '../types'

class Phase4MockAdapter implements PlaybackAdapter {
  sourceType: 'youtube' | 'local' = 'youtube'
  events: PlaybackAdapterEvents | null = null
  loadedTrack: Track | null = null
  isPlaying = false

  setEventListeners(events: PlaybackAdapterEvents | null): void {
    this.events = events
  }

  async load(track: Track): Promise<void> {
    this.loadedTrack = track
    this.events?.onStateChange('loading')
  }

  async play(): Promise<void> {
    this.isPlaying = true
    this.events?.onStateChange('playing')
  }

  pause(): void {
    this.isPlaying = false
    this.events?.onStateChange('paused')
  }

  seek(seconds: number): void {
    this.events?.onTimeUpdate(seconds, this.loadedTrack?.duration || 180)
  }

  setVolume(): void {}

  destroy(): void {
    this.pause()
    this.events = null
  }
}

describe('Phase 4: Search & Provider Fallback Chain', () => {
  let mockYouTube: Phase4MockAdapter

  beforeEach(() => {
    vi.restoreAllMocks()
    clearSearchCache()
    resetSearchInstances()
    clearSearchHistory()
    clearResolverCache()
    useQueueStore.getState().clearQueue()
    useSettingsStore.setState({ queueRemainingOnSearchClick: true })
    if (typeof window !== 'undefined') {
      window.location.hash = ''
    }

    playbackManager.resetForTesting()
    mockYouTube = new Phase4MockAdapter()
    adapterRegistry.register('youtube', () => mockYouTube)

    usePlayerStore.setState({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      currentTime: 0,
      duration: 180,
    })
  })

  // 1. Link Parser tests
  describe('linkParser', () => {
    it('parses valid YouTube video URLs and youtu.be shortlinks', () => {
      const standard = parseLinkUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      expect(standard).toEqual({ type: 'video', videoId: 'dQw4w9WgXcQ' })

      const musicYt = parseLinkUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share')
      expect(musicYt).toEqual({ type: 'video', videoId: 'dQw4w9WgXcQ' })

      const shortLink = parseLinkUrl('https://youtu.be/dQw4w9WgXcQ')
      expect(shortLink).toEqual({ type: 'video', videoId: 'dQw4w9WgXcQ' })
    })

    it('rejects YouTube Shorts with a clean descriptive message', () => {
      const shorts = parseLinkUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')
      expect(shorts.type).toBe('rejected')
      expect(shorts.message).toContain('Shorts are not supported')
    })

    it('parses YouTube Playlist URLs', () => {
      const playlist = parseLinkUrl('https://www.youtube.com/playlist?list=PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj')
      expect(playlist).toEqual({
        type: 'playlist',
        playlistId: 'PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj',
      })
    })

    it('identifies Spotify track, playlist, and album links', () => {
      const track = parseLinkUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT')
      expect(track.type).toBe('spotify_track')

      const playlist = parseLinkUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')
      expect(playlist.type).toBe('spotify_collection')
      expect(playlist.spotifyCollectionType).toBe('playlist')
      expect(playlist.spotifyCollectionId).toBe('37i9dQZF1DXcBWIGoYBM5M')

      const album = parseLinkUrl('https://open.spotify.com/album/1DFixLWuPkv3KT3TnV35m3')
      expect(album.type).toBe('spotify_collection')
      expect(album.spotifyCollectionType).toBe('album')
      expect(album.spotifyCollectionId).toBe('1DFixLWuPkv3KT3TnV35m3')
    })

    it('returns error for invalid or unrecognized URLs and routes normal text as query', () => {
      const text = parseLinkUrl('arijit singh tum hi ho')
      expect(text).toEqual({ type: 'query', query: 'arijit singh tum hi ho' })

      const invalid = parseLinkUrl('https://randomunknownwebsite.com/audio/song')
      expect(invalid.type).toBe('error')
    })
  })

  // Vite Dev Server Proxy Allowlist Security
  describe('Vite Search Proxy Security & Allowlist', () => {
    it('allows verified instance endpoints (search, suggestions, streams, video details)', () => {
      expect(isAllowedProxyTarget('https://pipedapi.ducks.party/search?q=kesariya')).toBe(true)
      expect(isAllowedProxyTarget('https://pipedapi.ducks.party/suggestions?query=kesariya')).toBe(true)
      expect(isAllowedProxyTarget('https://pipedapi.ducks.party/streams/jGBj55PMihM')).toBe(true)
      expect(isAllowedProxyTarget('https://yt.chocolatemoo53.com/api/v1/search?q=kesariya')).toBe(true)
      expect(isAllowedProxyTarget('https://yt.chocolatemoo53.com/api/v1/videos/jGBj55PMihM?fields=author')).toBe(true)
    })

    it('rejects targets outside allowlist with 403 (arbitrary domains, unapproved paths)', () => {
      expect(isAllowedProxyTarget('https://malicious-attacker.com/evil')).toBe(false)
      expect(isAllowedProxyTarget('https://google.com')).toBe(false)
      expect(isAllowedProxyTarget('http://169.254.169.254/latest/meta-data')).toBe(false)
      expect(isAllowedProxyTarget('https://pipedapi.ducks.party/unapproved-admin-path')).toBe(false)
      expect(isAllowedProxyTarget('javascript:alert(1)')).toBe(false)
      expect(isAllowedProxyTarget('')).toBe(false)
    })

    it('simulates proxy bypass handler and returns 403 status code for non-allowlisted target', async () => {
      const req = { url: '/api/search-proxy?target=' + encodeURIComponent('https://malicious-site.com/exploit') }
      let statusCode = 0
      let responseBody = ''
      const res = {
        writeHead: (status: number) => {
          statusCode = status
        },
        end: (body: string) => {
          responseBody = body
        },
      }

      const parsedUrl = new URL(req.url, 'http://localhost')
      const target = parsedUrl.searchParams.get('target')
      if (!target || !isAllowedProxyTarget(target)) {
        res.writeHead(403)
        res.end(JSON.stringify({ error: 'Target URL is not allowlisted' }))
      }

      expect(statusCode).toBe(403)
      expect(responseBody).toContain('Target URL is not allowlisted')
    })
  })

  // 2. Results Processing & Filtering
  describe('filterAndDedupeResults', () => {
    it('deduplicates by videoId, filters noise, and rejects invalid/out-of-range tracks', () => {
      const rawCandidates = [
        // 5 valid strict tracks (>= 5 triggers strict tier without fallback)
        { videoId: 'validVid001', title: 'Kesariya Song', author: 'Arijit Singh', duration: 240 },
        { videoId: 'validVid001', title: 'Kesariya Repost', author: 'Random Channel', duration: 240 },
        { videoId: 'validVid002', title: 'Tum Hi Ho', author: 'Mithoon', duration: 262 },
        { videoId: 'validVid003', title: 'Channa Mereya', author: 'Pritam', duration: 280 },
        { videoId: 'validVid004', title: 'Gerua', author: 'Arijit Singh', duration: 310 },
        { videoId: 'validVid005', title: 'Ae Dil Hai Mushkil', author: 'Pritam', duration: 270 },
        // Invalid video ID
        { videoId: 'invalid-id-too-short', title: 'Short ID', author: 'Artist', duration: 180 },
        { videoId: '', title: 'Empty ID', author: 'Artist', duration: 180 },
        // Noise filter (reaction)
        { videoId: 'noiseVid002', title: 'Reaction to Kesariya!', author: 'Vlogger', duration: 200 },
        // Noise filter (podcast)
        { videoId: 'noiseVid003', title: 'Music Podcast Ep 42', author: 'Host', duration: 300 },
        // Duration out of range (< 75s)
        { videoId: 'shortVid004', title: 'Sample Hook', author: 'Artist', duration: 45 },
        // Duration out of range (> 540s / 9m)
        { videoId: 'longVid0005', title: 'Full 10 Hour Loop', author: 'Looper', duration: 36000 },
      ]

      const filtered = filterAndDedupeResults(rawCandidates)
      expect(filtered.length).toBe(5)
      expect(filtered[0]?.youtubeVideoId).toBe('validVid001')
      expect(filtered.some((f) => f.youtubeVideoId === 'noiseVid002')).toBe(false)
      expect(filtered.some((f) => f.youtubeVideoId === 'noiseVid003')).toBe(false)
      expect(filtered.some((f) => f.youtubeVideoId === 'shortVid004')).toBe(false)
      expect(filtered.some((f) => f.youtubeVideoId === 'longVid0005')).toBe(false)
      expect(filtered.some((f) => f.youtubeVideoId === 'invalid-id-too-short')).toBe(false)
    })
  })

  // 3. Provider Race & Fallback
  describe('searchService provider race and fallback', () => {
    it('parallel races instances and picks the first valid winning provider', async () => {
      setSearchInstances([
        { url: 'https://failing-inst-1.local', type: 'invidious' },
        { url: 'https://winning-inst-2.local', type: 'piped' },
      ])

      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('failing-inst-1.local')) {
          return Promise.reject(new Error('Connection timed out'))
        }
        if (url.includes('winning-inst-2.local')) {
          return Promise.resolve({
            ok: true,
            json: async () => [
              {
                url: '/watch?v=winnerVid01',
                type: 'stream',
                title: 'Winning Song',
                uploaderName: 'Winning Artist',
                duration: 210,
              },
            ],
          })
        }
        return Promise.reject(new Error('Unknown url'))
      })
      vi.stubGlobal('fetch', mockFetch)

      const response = await executeSearch('test query')
      expect(response.results.length).toBe(1)
      expect(response.results[0]?.youtubeVideoId).toBe('winnerVid01')
      expect(response.provider).toContain('winning-inst-2.local')
      expect(response.failedProviders).toContain('https://failing-inst-1.local')

      vi.unstubAllGlobals()
    })

    it('falls back to YouTube Data API v3 when all public instances fail if API key present', async () => {
      setSearchInstances([{ url: 'https://fail-public.local', type: 'invidious' }])
      vi.stubEnv('VITE_YOUTUBE_API_KEY', 'TEST_MOCK_API_KEY')

      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('fail-public.local')) {
          return Promise.reject(new Error('502 Bad Gateway'))
        }
        if (url.includes('googleapis.com')) {
          return Promise.resolve({
            ok: true,
            json: async () => ({
              items: [
                {
                  id: { videoId: 'ytApiVid001' },
                  snippet: {
                    title: 'YouTube API Sourced Song',
                    channelTitle: 'Official Vevo',
                    thumbnails: { high: { url: 'https://i.ytimg.com/vi/ytApiVid001/hqdefault.jpg' } },
                  },
                },
              ],
            }),
          })
        }
        return Promise.reject(new Error('Unknown'))
      })
      vi.stubGlobal('fetch', mockFetch)

      const response = await executeSearch('api fallback query')
      expect(response.results.length).toBe(1)
      expect(response.results[0]?.youtubeVideoId).toBe('ytApiVid001')
      expect(response.provider).toBe('YouTube Data API v3')

      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
    })

    it('skips quietly and does not call Google API when public instances fail and no API key is set', async () => {
      setSearchInstances([{ url: 'https://fail-public.local', type: 'invidious' }])
      vi.stubEnv('VITE_YOUTUBE_API_KEY', '')

      const mockFetch = vi.fn().mockImplementation(() => Promise.reject(new Error('Network offline')))
      vi.stubGlobal('fetch', mockFetch)

      const response = await executeSearch('query with no key')
      expect(response.results.length).toBe(0)
      expect(response.provider).toBe('none')

      // Assert googleapis was never called
      const calledGoogle = mockFetch.mock.calls.some((call) =>
        String(call[0]).includes('googleapis.com')
      )
      expect(calledGoogle).toBe(false)

      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
    })
  })

  // 4. Queue playNext and Auto-Advance tests
  describe('queueStore.playNext & auto-advance integration', () => {
    it('playNext inserts at position 0 when currentIndex is -1, or immediately after currentIndex', () => {
      const track1: Track = { id: 't1', title: 'Track 1', artist: 'A', duration: 180, sourceType: 'youtube', youtubeVideoId: 'v1', createdAt: 1 }
      const track2: Track = { id: 't2', title: 'Track 2', artist: 'A', duration: 180, sourceType: 'youtube', youtubeVideoId: 'v2', createdAt: 2 }
      const nextInsert: Track = { id: 't-next', title: 'Play Next Track', artist: 'A', duration: 180, sourceType: 'youtube', youtubeVideoId: 'vn', createdAt: 3 }

      // 1. Idle state (currentIndex = -1)
      useQueueStore.getState().setQueue([track1, track2])
      useQueueStore.getState().setCurrentIndex(-1)

      useQueueStore.getState().playNext(nextInsert)
      expect(useQueueStore.getState().queue[0]?.id).toBe('t-next')
      expect(useQueueStore.getState().queue.length).toBe(3)

      // 2. Playing track at index 1
      useQueueStore.getState().setCurrentIndex(1)
      const secondInsert: Track = { id: 't-next-2', title: 'Second Next', artist: 'A', duration: 180, sourceType: 'youtube', youtubeVideoId: 'vn2', createdAt: 4 }
      useQueueStore.getState().playNext(secondInsert)

      // Must be inserted at index 2 (right after index 1)
      expect(useQueueStore.getState().queue[2]?.id).toBe('t-next-2')
      expect(useQueueStore.getState().currentIndex).toBe(1)
    })
  })

  // 5. Search History tests
  describe('searchHistory', () => {
    it('stores, deduplicates, and limits search history to 20 items', () => {
      for (let i = 1; i <= 25; i++) {
        addSearchHistory(`query ${i}`)
      }
      const history = getSearchHistory()
      expect(history.length).toBe(20)
      expect(history[0]).toBe('query 25')

      // Adding existing moves it to top
      addSearchHistory('query 20')
      const updated = getSearchHistory()
      expect(updated[0]).toBe('query 20')
      expect(updated.filter((q) => q === 'query 20').length).toBe(1)

      clearSearchHistory()
      expect(getSearchHistory().length).toBe(0)
    })
  })

  // 6. SearchView Component & 1-Click Play + Queue Auto-Advance Flow
  describe('SearchView Component UI & Auto-advance playback flow', () => {
    it('searches, displays results, plays on 1-click, and populates following results into Up next', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'resVid00001', title: 'Track One', author: 'Artist A', lengthSeconds: 200 },
            { videoId: 'resVid00002', title: 'Track Two', author: 'Artist B', lengthSeconds: 210 },
            { videoId: 'resVid00003', title: 'Track Three', author: 'Artist C', lengthSeconds: 220 },
          ],
        })
      )

      render(<SearchView />)

      const input = screen.getByPlaceholderText(/Search tracks/i)
      act(() => {
        fireEvent.change(input, { target: { value: 'arijit singh' } })
      })

      const searchBtn = screen.getByRole('button', { name: /Search/i })
      await act(async () => {
        fireEvent.click(searchBtn)
      })

      // Results rendered
      expect(screen.getByText('Track One')).toBeInTheDocument()
      expect(screen.getByText('Track Two')).toBeInTheDocument()
      expect(screen.getByText('Track Three')).toBeInTheDocument()

      // Click Result 0 ("Track One")
      const track1Row = screen.getByText('Track One').closest('div[class*="rounded-2xl"]')!
      await act(async () => {
        fireEvent.click(track1Row)
      })

      // Immediate play without dialog
      expect(usePlayerStore.getState().currentTrack?.title).toBe('Track One')
      expect(usePlayerStore.getState().currentTrack?.youtubeVideoId).toBe('resVid00001')

      // All tracks are in queue, with Result 0 at currentIndex 0
      const queue = useQueueStore.getState().queue
      expect(queue.length).toBe(3)
      expect(queue[0]?.title).toBe('Track One')
      expect(queue[1]?.title).toBe('Track Two')
      expect(queue[2]?.title).toBe('Track Three')
      expect(useQueueStore.getState().currentIndex).toBe(0)

      // Up next is tracks after index 0 (Track Two, Track Three)
      const upNextInitial = queue.slice(useQueueStore.getState().currentIndex + 1)
      expect(upNextInitial.length).toBe(2)

      // Test auto-advance flow: track 1 ends -> track 2 plays automatically
      act(() => {
        mockYouTube.events?.onEnded()
      })

      expect(usePlayerStore.getState().currentTrack?.title).toBe('Track Two')
      expect(usePlayerStore.getState().currentTrack?.youtubeVideoId).toBe('resVid00002')
      expect(useQueueStore.getState().currentIndex).toBe(1)
      const upNextAfterAdvance = useQueueStore.getState().queue.slice(useQueueStore.getState().currentIndex + 1)
      expect(upNextAfterAdvance.length).toBe(1)
      const historyAfterAdvance = useQueueStore.getState().queue.slice(0, useQueueStore.getState().currentIndex)
      expect(historyAfterAdvance.length).toBe(1)
      expect(historyAfterAdvance[0]?.title).toBe('Track One')

      // Track 2 ends -> track 3 plays automatically
      act(() => {
        mockYouTube.events?.onEnded()
      })

      expect(usePlayerStore.getState().currentTrack?.title).toBe('Track Three')
      expect(usePlayerStore.getState().currentTrack?.youtubeVideoId).toBe('resVid00003')
      expect(useQueueStore.getState().currentIndex).toBe(2)

      vi.unstubAllGlobals()
    })
  })

  // 7. Typo-Tolerant Search & Relaxed Filtering
  describe('Typo-Tolerance, Fuzzy Scoring & Multi-Tier Fallback', () => {
    it('normalizes queries removing punctuation, accents, and multiple spaces', () => {
      expect(normalizeQuery('ARIJIT  Singh')).toBe('arijit singh')
      expect(normalizeQuery('arijit-singh')).toBe('arijit singh')
      expect(normalizeQuery('  kesariya...  ')).toBe('kesariya')
    })

    it('computes fuzzy relevance scores and ranks matching songs higher', () => {
      const track1 = { title: 'Random Song', artist: 'Someone Else' }
      const track2 = { title: 'Tum Hi Ho', artist: 'Arijit Singh' }

      const score1 = computeRelevanceScore(track1, 'arjit sing')
      const score2 = computeRelevanceScore(track2, 'arjit sing')
      expect(score2).toBeGreaterThan(score1)

      const reranked = rerankByRelevance([track1, track2], 'arjit sing')
      expect(reranked[0]?.title).toBe('Tum Hi Ho')
    })

    it('falls back to relaxed filtering when strict results are fewer than 5', () => {
      const candidates = [
        { videoId: 'strictVid01', title: 'Music One', author: 'Artist A', duration: 200 },
        { videoId: 'strictVid02', title: 'Music Two', author: 'Artist B', duration: 210 },
        { videoId: 'relaxVid001', title: 'Live Medley 1', author: 'Artist C', duration: 620 },
        { videoId: 'relaxVid002', title: 'Live Medley 2', author: 'Artist D', duration: 750 },
        { videoId: 'relaxVid003', title: 'Concert Jam', author: 'Artist E', duration: 800 },
        { videoId: 'rejectVid01', title: 'Tech Podcast Ep 1', author: 'Podcaster', duration: 300 },
      ]

      const results = filterAndDedupeResults(candidates)
      expect(results.length).toBe(5)
      expect(results.some((r) => r.youtubeVideoId === 'relaxVid001')).toBe(true)
      expect(results.some((r) => r.youtubeVideoId === 'rejectVid01')).toBe(false)
    })

    it('triggers suggestions retry when initial query yields < 3 results', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/suggestions')) {
          return Promise.resolve({
            ok: true,
            json: async () => ['arijit singh songs'],
          })
        }
        if (url.includes('arjit%20sing')) {
          return Promise.resolve({
            ok: true,
            json: async () => [],
          })
        }
        if (url.includes('arijit%20singh%20songs')) {
          return Promise.resolve({
            ok: true,
            json: async () => [
              { videoId: 'resVid00010', title: 'Arijit Singh Song 1', author: 'Arijit Singh', lengthSeconds: 220 },
              { videoId: 'resVid00011', title: 'Arijit Singh Song 2', author: 'Arijit Singh', lengthSeconds: 230 },
              { videoId: 'resVid00012', title: 'Arijit Singh Song 3', author: 'Arijit Singh', lengthSeconds: 240 },
            ],
          })
        }
        return Promise.reject(new Error('Unknown url'))
      })
      vi.stubGlobal('fetch', mockFetch)

      const res = await executeSearch('arjit sing')
      expect(res.results.length).toBe(3)
      expect(res.correctedQuery).toBe('arijit singh songs')

      vi.unstubAllGlobals()
    })

    it('ignores stale suggestions when abort signal fires', async () => {
      const controller = new AbortController()
      controller.abort()

      const res = await fetchSearchSuggestions('test query', controller.signal)
      expect(res).toEqual([])
    })

    it('displays "Showing results for" in UI when autocorrect is returned', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((url: string) => {
          if (url.includes('/suggestions')) {
            return Promise.resolve({
              ok: true,
              json: async () => ['arijit singh'],
            })
          }
          if (url.includes('arijit%20sinh')) {
            return Promise.resolve({ ok: true, json: async () => [] })
          }
          return Promise.resolve({
            ok: true,
            json: async () => [
              { videoId: 'resVid00020', title: 'Kesariya', author: 'Arijit Singh', lengthSeconds: 200 },
              { videoId: 'resVid00021', title: 'Tum Hi Ho', author: 'Arijit Singh', lengthSeconds: 210 },
              { videoId: 'resVid00022', title: 'Channa Mereya', author: 'Arijit Singh', lengthSeconds: 220 },
            ],
          })
        })
      )

      render(<SearchView />)
      const input = screen.getByPlaceholderText(/Search tracks/i)
      act(() => {
        fireEvent.change(input, { target: { value: 'arijit sinh' } })
      })

      const searchBtn = screen.getByRole('button', { name: /Search/i })
      await act(async () => {
        fireEvent.click(searchBtn)
      })

      expect(await screen.findByText(/Showing results for/i)).toBeInTheDocument()
      expect(screen.getAllByText('arijit singh').length).toBeGreaterThan(0)

      vi.unstubAllGlobals()
    })
  })

  // 8. Queue Count Flow & Settings Behavior
  describe('Queue Count Flow & Settings Behavior', () => {
    it('verifies 20 results: click 1st song -> Up next is 19; 1st song ends -> Now Playing 2nd, Up next 18, History 1', async () => {
      useSettingsStore.setState({ queueRemainingOnSearchClick: true })
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      const mock20Tracks = Array.from({ length: 20 }, (_, i) => ({
        videoId: `vidMock${String(i).padStart(4, '0')}`,
        title: `Track ${String(i).padStart(2, '0')}`,
        author: 'Arijit Singh',
        lengthSeconds: 200,
      }))

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => mock20Tracks,
        })
      )

      render(<SearchView />)
      const input = screen.getByPlaceholderText(/Search tracks/i)
      act(() => {
        fireEvent.change(input, { target: { value: 'arijit singh' } })
      })

      const searchBtn = screen.getByRole('button', { name: /Search/i })
      await act(async () => {
        fireEvent.click(searchBtn)
      })

      // Click 1st song ("Track 00")
      const song1Row = screen.getByText('Track 00').closest('div[class*="rounded-2xl"]')!
      await act(async () => {
        fireEvent.click(song1Row)
      })

      const qStore = useQueueStore.getState()
      expect(qStore.queue.length).toBe(20)
      expect(qStore.currentIndex).toBe(0)
      expect(usePlayerStore.getState().currentTrack?.title).toBe('Track 00')

      // Up next = queue.slice(currentIndex + 1)
      const upNextInitial = qStore.queue.slice(qStore.currentIndex + 1)
      const historyInitial = qStore.currentIndex > 0 ? qStore.queue.slice(0, qStore.currentIndex) : []
      expect(upNextInitial.length).toBe(19)
      expect(historyInitial.length).toBe(0)

      // 1st song ends -> advances to 2nd song
      act(() => {
        mockYouTube.events?.onEnded()
      })

      const qStoreAfter1st = useQueueStore.getState()
      expect(qStoreAfter1st.currentIndex).toBe(1)
      expect(usePlayerStore.getState().currentTrack?.title).toBe('Track 01')

      const upNextAfter1st = qStoreAfter1st.queue.slice(qStoreAfter1st.currentIndex + 1)
      const historyAfter1st = qStoreAfter1st.currentIndex > 0 ? qStoreAfter1st.queue.slice(0, qStoreAfter1st.currentIndex) : []
      expect(upNextAfter1st.length).toBe(18)
      expect(historyAfter1st.length).toBe(1)
      expect(historyAfter1st[0]?.title).toBe('Track 00')

      vi.unstubAllGlobals()
    })

    it('when queueRemainingOnSearchClick is false, clicking a search result plays song but leaves queue untouched', async () => {
      useSettingsStore.setState({ queueRemainingOnSearchClick: false })
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'resVid00010', title: 'Single Track', author: 'Singer', lengthSeconds: 200 },
            { videoId: 'resVid00011', title: 'Other Track', author: 'Singer', lengthSeconds: 210 },
          ],
        })
      )

      render(<SearchView />)
      const input = screen.getByPlaceholderText(/Search tracks/i)
      act(() => {
        fireEvent.change(input, { target: { value: 'single play query' } })
      })

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Search/i }))
      })

      const trackRow = screen.getByText('Single Track').closest('div[class*="rounded-2xl"]')!
      await act(async () => {
        fireEvent.click(trackRow)
      })

      expect(usePlayerStore.getState().currentTrack?.title).toBe('Single Track')
      expect(useQueueStore.getState().queue.length).toBe(0)
      expect(useQueueStore.getState().currentIndex).toBe(-1)

      vi.unstubAllGlobals()
    })
  })

  // 9. Official Video Resolver
  describe('Official Video Resolver', () => {
    const originalTrack: Track = {
      id: 'yt-topicTrack1',
      title: 'Tera Fitoor (From "Genius")',
      artist: 'Arijit Singh - Topic',
      duration: 310, // 5:10
      sourceType: 'youtube',
      youtubeVideoId: 'topicTrack1',
      audioVideoId: 'topicTrack1',
      resolvedFrom: 'audio',
      createdAt: Date.now(),
    }

    it('(a) Kesariya ke candidates mein "Channa Mereya" reject hota hai (Title Gate)', () => {
      const kesariyaTrack: Track = {
        id: 'yt-kesariya1',
        title: 'Kesariya (From "Brahmastra")',
        artist: 'Arijit Singh - Topic',
        duration: 268,
        sourceType: 'youtube',
        youtubeVideoId: 'kesariya1',
        createdAt: Date.now(),
      }
      const channaCandidate = {
        videoId: 'jglVv0JfZUc',
        title: 'Channa Mereya',
        channel: 'Arijit Singh',
        duration: 292,
      }
      const evalRes = evaluateCandidate(channaCandidate, kesariyaTrack, cleanTrackTitle(kesariyaTrack.title))
      expect(evalRes.pass).toBe(false)
      expect(evalRes.rejectReason).toContain('Title Gate failed')
    })

    it('(b) Ghar Aaja ke candidates mein "Tip Tip Barsa Paani" reject hota hai (Title Gate)', () => {
      const gharAajaTrack: Track = {
        id: 'yt-gharaaja1',
        title: 'Ghar Aaja (From "Gadar 2")',
        artist: 'Udit Narayan, Alka Yagnik - Topic',
        duration: 280,
        sourceType: 'youtube',
        youtubeVideoId: 'gharaaja1',
        createdAt: Date.now(),
      }
      const tipTipCandidate = {
        videoId: 'VMsn5-a45-s',
        title: 'Tip Tip Barsa Paani (From "Mohra")',
        channel: 'Udit Narayan',
        duration: 348,
      }
      const evalRes = evaluateCandidate(tipTipCandidate, gharAajaTrack, cleanTrackTitle(gharAajaTrack.title))
      expect(evalRes.pass).toBe(false)
      expect(evalRes.rejectReason).toContain('Title Gate failed')
    })

    it('(c) "Tera Fitoor (Jhankar)" reject hota hai (Version Guard), aur "Tera Fitoor Full Video" trusted channel ke saath accept hota hai', () => {
      const jhankarCandidate = {
        videoId: 'xOvSvZph1Y4',
        title: 'Tera Fitoor (Jhankar)',
        channel: 'Arijit Singh',
        duration: 308,
      }
      const resJhankar = evaluateCandidate(jhankarCandidate, originalTrack, cleanTrackTitle(originalTrack.title))
      expect(resJhankar.pass).toBe(false)
      expect(resJhankar.rejectReason).toContain('Version Guard failed')

      const officialCandidate = {
        videoId: 'jGBj55PMihM',
        title: 'Tera Fitoor Full Video - Genius | Utkarsh Sharma, Ishita Chauhan | Arijit Singh | Himesh Reshammiya',
        channel: 'Tips Official',
        duration: 300,
        channelVerified: true,
      }
      const resOfficial = evaluateCandidate(officialCandidate, originalTrack, cleanTrackTitle(originalTrack.title))
      expect(resOfficial.pass).toBe(true)
      expect(resOfficial.score).toBeGreaterThanOrEqual(50)
    })

    it('(d) "saniya music s.k.d" jaisa random channel reject hota hai (Trust Gate)', () => {
      const bulleyaTrack: Track = {
        id: 'yt-bulleya1',
        title: 'Bulleya (From "Ae Dil Hai Mushkil")',
        artist: 'Amit Mishra, Shilpa Rao - Topic',
        duration: 349,
        sourceType: 'youtube',
        youtubeVideoId: 'bulleya1',
        createdAt: Date.now(),
      }
      const randomChannelCandidate = {
        videoId: 'a7bqJhC3CzM',
        title: 'Bulleya Full Video - ADHM|Ranbir, Aishwarya|Amit Mishra,Shilpa Rao|Pritam|Karan Johar',
        channel: 'saniya music s.k.d',
        duration: 332,
        channelVerified: false,
      }
      const trustRes = checkTrustGate(randomChannelCandidate.channel, bulleyaTrack.artist, randomChannelCandidate.channelVerified)
      expect(trustRes.pass).toBe(false)
      expect(trustRes.reason).toContain('Trust Gate failed')
      const resRandom = evaluateCandidate(randomChannelCandidate, bulleyaTrack, cleanTrackTitle(bulleyaTrack.title))
      expect(resRandom.tier).not.toBe('A')
    })

    it('(e) lyric/lyrical/audio/live/cover candidates reject hote hain (Version Guard)', () => {
      const lyricCand = { videoId: 'ly1', title: 'Tera Fitoor Lyrical Video', channel: 'Tips Official', duration: 310 }
      const audioCand = { videoId: 'au1', title: 'Tera Fitoor Full Audio Song', channel: 'Tips Official', duration: 310 }
      const liveCand = { videoId: 'li1', title: 'Tera Fitoor Live Concert', channel: 'Tips Official', duration: 310 }
      const coverCand = { videoId: 'co1', title: 'Tera Fitoor Acoustic Cover', channel: 'Tips Official', duration: 310 }

      expect(checkVersionGuard(originalTrack.title, lyricCand.title).pass).toBe(false)
      expect(checkVersionGuard(originalTrack.title, audioCand.title).pass).toBe(false)
      expect(checkVersionGuard(originalTrack.title, liveCand.title).pass).toBe(false)
      expect(checkVersionGuard(originalTrack.title, coverCand.title).pass).toBe(false)
    })

    it('(f) sab reject hone par resolver returns null (original audio preserved)', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'bad1', title: 'Random Song', author: 'Random Channel', lengthSeconds: 100 },
          ],
        })
      )

      const res = await resolveOfficialVideo(originalTrack)
      expect(res).toBeNull()
      vi.unstubAllGlobals()
    })

    it('empty-channel candidate enrichment ke baad trust gate pass karta hai', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'piped' }])
      const unenrichedCandidate = {
        videoId: 'jGBj55PMihM',
        title: 'Tera Fitoor Full Video - Genius | Utkarsh Sharma, Ishita Chauhan | Arijit Singh',
        channel: '',
        duration: 300,
      }
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            uploader: 'Tips Official',
            uploaderVerified: true,
            duration: 300,
          }),
        })
      )
      const enriched = await enrichCandidateChannel(unenrichedCandidate, new AbortController().signal)
      expect(enriched.channel).toBe('Tips Official')
      expect(enriched.channelVerified).toBe(true)

      const evalRes = evaluateCandidate(enriched, originalTrack, cleanTrackTitle(originalTrack.title))
      expect(evalRes.pass).toBe(true)
      expect(evalRes.tier).toBe('A')

      vi.unstubAllGlobals()
    })

    it('enrichment timeout par empty-channel candidate reject hota hai (guess nahi)', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'piped' }])
      const unenrichedCandidate = {
        videoId: 'noEnrich0001',
        title: 'Tera Fitoor Song | Arijit Singh',
        channel: '',
        duration: 300,
      }
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(() => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 50)))
      )
      const ctrl = new AbortController()
      setTimeout(() => ctrl.abort(), 10)
      const res = await enrichCandidateChannel(unenrichedCandidate, ctrl.signal)
      expect(res.channel).toBe('')

      const evalRes = evaluateCandidate(res, originalTrack, cleanTrackTitle(originalTrack.title))
      expect(evalRes.pass).toBe(false)
      expect(evalRes.rejectReason).toContain('Trust Gate failed')

      vi.unstubAllGlobals()
    })

    it('multi-artist gate passes when secondary artist matches title or channel', () => {
      const bulleyaTrack: Track = {
        id: 'yt-bulleyaMulti',
        title: 'Bulleya (From "Ae Dil Hai Mushkil")',
        artist: 'Amit Mishra, Shilpa Rao - Topic',
        duration: 349,
        sourceType: 'youtube',
        youtubeVideoId: 'bulleyaMulti',
        createdAt: Date.now(),
      }
      const shilpaCandidate = 'Bulleya Song | Shilpa Rao in Studio | Ae Dil Hai Mushkil'
      const res = checkArtistGate(bulleyaTrack.artist, shilpaCandidate, '', bulleyaTrack.title)
      expect(res.pass).toBe(true)
    })

    it('film-naam gate passes when candidate title has film name and channel is trusted', () => {
      const geniusTrack: Track = {
        id: 'yt-genius001',
        title: 'Tera Fitoor (From "Genius")',
        artist: 'Unknown Artist - Topic',
        duration: 310,
        sourceType: 'youtube',
        youtubeVideoId: 'genius001',
        createdAt: Date.now(),
      }
      const candidateTitle = 'Tera Fitoor Full Video - Genius'
      const res = checkArtistGate(geniusTrack.artist, candidateTitle, 'Tips Official', geniusTrack.title)
      expect(res.pass).toBe(true)
    })

    it('Tier B tab hi chalta hai jab Tier A na ho (aur Tier A hone par Tier A jeetta hai)', async () => {
      clearResolverCache()
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            {
              videoId: 'tierBvid001',
              title: 'Tera Fitoor Official Video Song | Arijit Singh',
              author: 'Untrusted Reuploader',
              lengthSeconds: 310,
            },
            {
              videoId: 'tierAvid001',
              title: 'Tera Fitoor Full Video - Genius | Arijit Singh',
              author: 'Tips Official',
              lengthSeconds: 310,
            },
          ],
        })
      )

      const res = await resolveOfficialVideo(originalTrack)
      expect(res?.tier).toBe('A')
      expect(res?.videoId).toBe('tierAvid001')

      clearResolverCache()
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            {
              videoId: 'tierBvid002',
              title: 'Tera Fitoor Official Video Song | Arijit Singh',
              author: 'Untrusted Reuploader',
              lengthSeconds: 310,
            },
          ],
        })
      )

      const resB = await resolveOfficialVideo(originalTrack)
      expect(resB?.tier).toBe('B')
      expect(resB?.videoId).toBe('tierBvid002')
      vi.unstubAllGlobals()
    })

    it('(g) provider parse: author kabhi upload date nahi hota', async () => {
      const { queryPipedInstance } = await import('../services/search/pipedProvider')
      const { queryInvidiousInstance } = await import('../services/search/invidiousProvider')

      vi.stubGlobal(
        'fetch',
        vi.fn()
          .mockResolvedValueOnce({
            ok: true,
            json: async () => [
              {
                url: '/watch?v=dateVid0001',
                type: 'stream',
                title: 'Some Song',
                uploaderName: '28 Oct 2025',
                uploadedDate: '28 Oct 2025',
                uploaderVerified: false,
                duration: 200,
              },
            ],
          })
          .mockResolvedValueOnce({
            ok: true,
            json: async () => [
              {
                videoId: 'dateVid0002',
                type: 'video',
                title: 'Another Song',
                author: '10 Apr 2022',
                authorVerified: false,
                lengthSeconds: 220,
              },
            ],
          })
      )

      const pipedRes = await queryPipedInstance('https://mock-piped.local', 'test')
      expect(pipedRes[0]?.author).toBeUndefined()
      expect(pipedRes[0]?.channelVerified).toBe(false)

      const invidiousRes = await queryInvidiousInstance('https://mock-invidious.local', 'test')
      expect(invidiousRes[0]?.author).toBeUndefined()
      expect(invidiousRes[0]?.channelVerified).toBe(false)

      vi.unstubAllGlobals()
    })

    it('(h) "Try next match" agla candidate chunta hai aur override persist hota hai', async () => {
      const { tryNextCandidate, getResolverOverride } = await import('../services/playback/videoResolver')
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'match000001', title: 'Tera Fitoor Official Video', author: 'Tips Official', lengthSeconds: 310 },
            { videoId: 'match000002', title: 'Tera Fitoor Full Video Song', author: 'Tips Official', lengthSeconds: 305 },
          ],
        })
      )

      const first = await resolveOfficialVideo(originalTrack)
      expect(first?.videoId).toBe('match000001')

      const trackPlaying = { ...originalTrack, youtubeVideoId: 'match000001' }
      const next = await tryNextCandidate(trackPlaying)
      expect(next?.videoId).toBe('match000002')

      const override = getResolverOverride(originalTrack)
      expect(override).toEqual({
        mode: 'video',
        videoId: 'match000002',
        title: 'Tera Fitoor Full Video Song',
        channel: 'Tips Official',
        tier: 'A',
      })

      vi.unstubAllGlobals()
    })

    it('(i) "Use audio only" override resolver ko bypass karta hai', async () => {
      const { setOverrideAudioOnly, getResolverOverride } = await import('../services/playback/videoResolver')
      setOverrideAudioOnly(originalTrack)

      const override = getResolverOverride(originalTrack)
      expect(override).toEqual({ mode: 'audio' })

      const fetchSpy = vi.fn()
      vi.stubGlobal('fetch', fetchSpy)
      const res = await resolveOfficialVideo(originalTrack)
      expect(res).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()

      vi.unstubAllGlobals()
    })

    it('rejects candidates whose duration is drastically different (>30% or <-10%)', () => {
      const candidateFar = {
        videoId: 'offVidFar01',
        title: 'Tera Fitoor Official Video',
        channel: 'Tips Official',
        duration: 120,
      }
      const scoreRes = scoreCandidate(candidateFar, originalTrack, cleanTrackTitle(originalTrack.title))
      expect(scoreRes.score).toBeLessThan(0)
      expect(scoreRes.rejectReason).toContain('outside')
    })

    it('cache hit returns stored entry without triggering network search', async () => {
      const fetchSpy = vi.fn()
      vi.stubGlobal('fetch', fetchSpy)

      const cachedData = {
        videoId: 'offVid00001',
        title: 'Tera Fitoor Official Video',
        channel: 'Tips Official',
        duration: 315,
        score: 95,
      }
      const { setCacheEntry } = await import('../services/playback/videoResolver')
      setCacheEntry(originalTrack.id, cachedData)

      const result = await resolveOfficialVideo(originalTrack)
      expect(result?.videoId).toBe('offVid00001')
      expect(fetchSpy).not.toHaveBeenCalled()

      vi.unstubAllGlobals()
    })

    it('timeout or failure returns null and original track audio is preserved', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(() => new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 50)))
      )

      const result = await resolveOfficialVideo(originalTrack, 10)
      expect(result).toBeNull()

      vi.unstubAllGlobals()
    })
  })

  // 10. Playback Wiring, Error Fallback & Entry Points
  describe('Playback Wiring & Entry Points', () => {
    it('(f) playTrack routes through resolver: resolves official video while preserving track title/artist', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'offVidTSer1', title: 'Kesariya Official Music Video', author: 'Sony Music India', lengthSeconds: 260 },
          ],
        })
      )

      const topicTrack: Track = {
        id: 'yt-kesariyaAud',
        title: 'Kesariya (From "Brahmastra")',
        artist: 'Arijit Singh - Topic',
        duration: 255,
        sourceType: 'youtube',
        youtubeVideoId: 'kesariyaAud',
        audioVideoId: 'kesariyaAud',
        resolvedFrom: 'audio',
        createdAt: Date.now(),
      }

      await act(async () => {
        await usePlayerStore.getState().playTrack(topicTrack)
      })

      const curr = usePlayerStore.getState().currentTrack
      expect(curr).not.toBeNull()
      expect(curr?.youtubeVideoId).toBe('offVidTSer1') // official video loaded into player!
      expect(curr?.audioVideoId).toBe('kesariyaAud') // original audio preserved!
      expect(curr?.resolvedFrom).toBe('official')
      expect(curr?.title).toBe('Kesariya (From "Brahmastra")') // display title preserved!

      vi.unstubAllGlobals()
    })

    it('(g) embed error 150 automatically falls back to audioVideoId once and writes none to cache', async () => {
      const trackWithOfficial: Track = {
        id: 'yt-blockedVid1',
        title: 'Blocked Song',
        artist: 'Artist',
        duration: 200,
        sourceType: 'youtube',
        youtubeVideoId: 'blockedOff01',
        audioVideoId: 'audioBackup1',
        resolvedFrom: 'official',
        createdAt: Date.now(),
      }

      usePlayerStore.setState({ currentTrack: trackWithOfficial, status: 'playing' })

      // Simulate YouTube embed blocked error (code 150)
      act(() => {
        usePlayerStore.getState().setErrorMessage('Playback error 150: Video blocked from playback in embeds')
      })

      // Must have fallen back to audioBackup1
      expect(mockYouTube.loadedTrack?.youtubeVideoId).toBe('audioBackup1')
      expect(mockYouTube.loadedTrack?.resolvedFrom).toBe('audio')
    })

    it('(h) stale resolve from quick song changes is ignored', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      let resolveSlowFetch: (val: unknown) => void = () => {}
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation((url: string) => {
          if (url.includes('Song%20One') || url.includes('song1')) {
            return new Promise((resolve) => {
              resolveSlowFetch = resolve
            })
          }
          return Promise.resolve({
            ok: true,
            json: async () => [
              { videoId: 'song2Official', title: 'Song Two Official', author: 'T-Series', lengthSeconds: 220 },
            ],
          })
        })
      )

      const song1: Track = {
        id: 'yt-song111111',
        title: 'Song One',
        artist: 'Artist',
        duration: 200,
        sourceType: 'youtube',
        youtubeVideoId: 'song111111',
        createdAt: Date.now(),
      }

      const song2: Track = {
        id: 'yt-song222222',
        title: 'Song Two',
        artist: 'Artist',
        duration: 220,
        sourceType: 'youtube',
        youtubeVideoId: 'song222222',
        createdAt: Date.now(),
      }

      // User starts song 1 (slow resolve in progress)
      void usePlayerStore.getState().playTrack(song1)

      // User immediately clicks song 2
      await act(async () => {
        await usePlayerStore.getState().playTrack(song2)
      })

      // Now song 1 resolve finishes later
      act(() => {
        resolveSlowFetch({
          ok: true,
          json: async () => [{ videoId: 'slowResolved', title: 'Song One Official', author: 'T-Series', lengthSeconds: 200 }],
        })
      })

      // The player must still be on song 2, not overwritten by song 1
      expect(mockYouTube.loadedTrack?.title).toBe('Song Two')

      vi.unstubAllGlobals()
    })

    it('(i) Videos | Songs toggle is NOT rendered in UI and mode= parameter is ignored', () => {
      render(<SearchView />)
      expect(screen.queryByRole('button', { name: /^Videos$/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /^Songs$/i })).toBeNull()

      const parsed = parseHash('#/search?q=arijit&mode=videos')
      expect(parsed).toEqual({ tab: 'search', query: 'arijit' })
      expect((parsed as unknown as Record<string, unknown>).mode).toBeUndefined()
    })

    it('(j) persisted track on refresh resolves official video on Play click', async () => {
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            { videoId: 'offRehyd001', title: 'Persisted Song Official Video', author: 'T-Series', lengthSeconds: 240 },
          ],
        })
      )

      const persistedTrack: Track = {
        id: 'yt-persisted01',
        title: 'Persisted Song',
        artist: 'Artist',
        duration: 240,
        sourceType: 'youtube',
        youtubeVideoId: 'persisted01',
        audioVideoId: 'persisted01',
        resolvedFrom: 'audio',
        createdAt: Date.now(),
      }

      usePlayerStore.setState({
        currentTrack: persistedTrack,
        currentTime: 50,
        status: 'paused',
        isPlaying: false,
      })

      await act(async () => {
        await usePlayerStore.getState().play()
      })

      expect(mockYouTube.loadedTrack?.youtubeVideoId).toBe('offRehyd001')
      expect(usePlayerStore.getState().currentTime).toBe(50)

      vi.unstubAllGlobals()
    })

    it('(k) cleanArtistName strips " - Topic" suffix for clean UI display', () => {
      expect(cleanArtistName('Arijit Singh - Topic')).toBe('Arijit Singh')
      expect(cleanArtistName('Pritam - Topic')).toBe('Pritam')
      expect(cleanArtistName('A. R. Rahman')).toBe('A. R. Rahman')
    })
  })
})
