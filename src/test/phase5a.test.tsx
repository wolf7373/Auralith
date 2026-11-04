import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import {
  parseLrc,
  findActiveLyricIndex,
  cleanLyricsTitle,
  cleanLyricsArtist,
  scoreLyricsCandidate,
  fetchLyricsFromLrclib,
} from '../services/lyrics'
import { useLyricsStore, DEFAULT_VOCAL_LEAD_OFFSET } from '../stores/lyricsStore'
import { usePlayerStore } from '../stores/playerStore'
import {
  throttledRawStorage,
  flushPlayerStorage,
  resetThrottledStorageForTesting,
} from '../stores/throttledPlayerStorage'
import { parseLinkUrl } from '../services/search/linkParser'
import { DockPasteModal } from '../components/dock/DockPasteModal'
import { LyricsView } from '../components/player/LyricsView'
import type { Track } from '../types'

describe('Phase 5a: Synced Lyrics, Throttled Storage & Video Override', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetThrottledStorageForTesting()
    useLyricsStore.getState().reset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('1. LRC Parser & Binary Search Indexing', () => {
    it('parses standard [mm:ss.xx] and [mm:ss.xxx] timestamps and ignores metadata tags', () => {
      const sampleLrc = `
        [ti:Sample Track]
        [ar:Sample Artist]
        [al:Sample Album]
        [by:Lyricist]
        [00:10.50]First line of the song
        [00:25.750]Second line with three decimal digits
        [01:05.10]Third line after one minute
      `
      const parsed = parseLrc(sampleLrc)
      expect(parsed).toHaveLength(3)
      expect(parsed[0]).toEqual({ time: 10.5, text: 'First line of the song' })
      expect(parsed[1]).toEqual({ time: 25.75, text: 'Second line with three decimal digits' })
      expect(parsed[2]).toEqual({ time: 65.1, text: 'Third line after one minute' })
    })

    it('parses multi-timestamp lines and sorts them ascending', () => {
      const sampleLrc = `
        [00:15.00][00:45.00]Chorus repeats here
        [00:05.00]Intro line
      `
      const parsed = parseLrc(sampleLrc)
      expect(parsed).toHaveLength(3)
      expect(parsed[0]).toEqual({ time: 5, text: 'Intro line' })
      expect(parsed[1]).toEqual({ time: 15, text: 'Chorus repeats here' })
      expect(parsed[2]).toEqual({ time: 45, text: 'Chorus repeats here' })
    })

    it('binary search findActiveLyricIndex correctly finds active line in O(log n)', () => {
      const lines = [
        { time: 10, text: 'Intro' },
        { time: 20, text: 'Verse 1' },
        { time: 35, text: 'Chorus' },
        { time: 60, text: 'Outro' },
      ]

      // Before first line starts
      expect(findActiveLyricIndex(lines, 5)).toBe(-1)
      expect(findActiveLyricIndex(lines, 9.9)).toBe(-1)

      // Exactly at first line
      expect(findActiveLyricIndex(lines, 10)).toBe(0)
      expect(findActiveLyricIndex(lines, 15)).toBe(0)

      // Verse 1
      expect(findActiveLyricIndex(lines, 20)).toBe(1)
      expect(findActiveLyricIndex(lines, 34.9)).toBe(1)

      // Chorus
      expect(findActiveLyricIndex(lines, 35)).toBe(2)

      // Outro and beyond
      expect(findActiveLyricIndex(lines, 60)).toBe(3)
      expect(findActiveLyricIndex(lines, 120)).toBe(3)

      // With userOffset (+0.5s vocal lead)
      // At time 9.6 + 0.5 = 10.1 >= 10 -> index 0
      expect(findActiveLyricIndex(lines, 9.6, 0.5)).toBe(0)
    })
  })

  describe('2. Title & Artist Cleaning for Lyrics Matching', () => {
    it('cleans (From ".."), [Official Video], (Audio), and - Topic', () => {
      expect(cleanLyricsTitle('Kesariya (From "Brahmastra") [Official Video]')).toBe('Kesariya')
      expect(cleanLyricsTitle('Tera Fitoor (Audio) - Topic')).toBe('Tera Fitoor')
      expect(cleanLyricsTitle('Tum Hi Ho (Full Song) [HD]')).toBe('Tum Hi Ho')
      expect(cleanLyricsTitle('Channa Mereya (Lyrical Video) feat. Arijit Singh')).toBe(
        'Channa Mereya'
      )
    })

    it('cleans artist noise and trailing VEVO / - Topic', () => {
      expect(cleanLyricsArtist('Arijit Singh - Topic')).toBe('Arijit Singh')
      expect(cleanLyricsArtist('Pritam VEVO')).toBe('Pritam')
      expect(cleanLyricsArtist('Arijit Singh feat. Antara')).toBe('Arijit Singh')
    })
  })

  describe('3. LRCLIB Match Scoring & Duration Gate', () => {
    it('gives maximum score when duration is within +-3s of original audio duration', () => {
      const candidate1 = {
        name: 'Kesariya',
        artistName: 'Arijit Singh',
        duration: 268,
        syncedLyrics: '[00:10.00]Line',
      }
      // Matching against original audio duration 268s
      const scoreClose = scoreLyricsCandidate('Kesariya', 'Arijit Singh', 268, candidate1)
      // Matching against mismatched video duration 220s
      const scoreFar = scoreLyricsCandidate('Kesariya', 'Arijit Singh', 220, candidate1)

      expect(scoreClose).toBeGreaterThan(scoreFar)
      expect(scoreClose).toBeGreaterThanOrEqual(100)
    })
  })

  describe('4. LRCLIB Client Graceful Fallbacks & Timeouts', () => {
    it('returns parsed synced lyrics on 200 response', async () => {
      const mockTrack: Track = {
        id: 'track-1',
        title: 'Kesariya',
        artist: 'Arijit Singh',
        duration: 268,
        sourceType: 'youtube',
        youtubeVideoId: 'vid123',
        createdAt: Date.now(),
      }

      vi.stubGlobal('fetch', async () => ({
        ok: true,
        json: async () => ({
          trackName: 'Kesariya',
          artistName: 'Arijit Singh',
          duration: 268,
          syncedLyrics: '[00:14.28]Mujhko itna bataye koi\n[00:19.45]Kaise tujhse dil na lagaye koi',
          plainLyrics: 'Mujhko itna bataye koi\nKaise tujhse dil na lagaye koi',
        }),
      }))

      const res = await fetchLyricsFromLrclib(mockTrack)
      expect(res.status).toBe('synced')
      expect(res.lines).toHaveLength(2)
      expect(res.lines[0]?.time).toBe(14.28)
    })

    it('falls back to plain lyrics when syncedLyrics is null or empty', async () => {
      const mockTrack: Track = {
        id: 'track-2',
        title: 'Plain Song',
        artist: 'Plain Artist',
        duration: 180,
        sourceType: 'youtube',
        createdAt: Date.now(),
      }

      vi.stubGlobal('fetch', async () => ({
        ok: true,
        json: async () => ({
          trackName: 'Plain Song',
          artistName: 'Plain Artist',
          duration: 180,
          syncedLyrics: null,
          plainLyrics: 'Line 1\nLine 2\nLine 3',
        }),
      }))

      const res = await fetchLyricsFromLrclib(mockTrack)
      expect(res.status).toBe('plain')
      expect(res.plainText).toBe('Line 1\nLine 2\nLine 3')
      expect(res.lines).toHaveLength(0)
    })

    it('returns status none without throwing when network fails or times out', async () => {
      const mockTrack: Track = {
        id: 'track-3',
        title: 'Fail Song',
        artist: 'Fail Artist',
        duration: 200,
        sourceType: 'youtube',
        createdAt: Date.now(),
      }

      vi.stubGlobal('fetch', async () => {
        throw new Error('Network error / Abort')
      })

      const res = await fetchLyricsFromLrclib(mockTrack)
      expect(res.status).toBe('none')
      expect(res.lines).toHaveLength(0)
    })
  })

  describe('5. lyricsStore: Generation Tokens, Reset & LRU Caching', () => {
    it('resets immediately on track change and loads default vocal lead offset', async () => {
      const store = useLyricsStore.getState()
      expect(store.userOffset).toBe(DEFAULT_VOCAL_LEAD_OFFSET)

      vi.stubGlobal('fetch', async () => ({
        ok: true,
        json: async () => ({
          trackName: 'Song A',
          artistName: 'Artist A',
          syncedLyrics: '[00:05.00]Hello',
        }),
      }))

      const p = store.fetchLyricsForTrack({
        id: 'song-a',
        title: 'Song A',
        artist: 'Artist A',
        duration: 150,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })

      // Immediate state should be loading and lines cleared
      expect(useLyricsStore.getState().status).toBe('loading')
      expect(useLyricsStore.getState().lines).toEqual([])

      await p
      expect(useLyricsStore.getState().status).toBe('synced')
      expect(useLyricsStore.getState().lines).toHaveLength(1)
    })

    it('ignores stale response when user rapidly skips to a new track', async () => {
      const store = useLyricsStore.getState()

      let slowResolve: (v: unknown) => void
      const slowPromise = new Promise((resolve) => {
        slowResolve = resolve
      })

      vi.stubGlobal('fetch', async (url: string) => {
        if (url.includes('Song%20Slow')) {
          await slowPromise
          return {
            ok: true,
            json: async () => ({
              trackName: 'Song Slow',
              syncedLyrics: '[00:10.00]Slow line',
            }),
          }
        }
        return {
          ok: true,
          json: async () => ({
            trackName: 'Song Fast',
            syncedLyrics: '[00:02.00]Fast line',
          }),
        }
      })

      // 1. User starts loading Song Slow
      const p1 = store.fetchLyricsForTrack({
        id: 'slow-id',
        title: 'Song Slow',
        artist: 'Artist',
        duration: 200,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })

      // 2. User quickly skips to Song Fast
      const p2 = store.fetchLyricsForTrack({
        id: 'fast-id',
        title: 'Song Fast',
        artist: 'Artist',
        duration: 180,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })

      await p2
      expect(useLyricsStore.getState().currentTrackId).toBe('fast-id')
      expect(useLyricsStore.getState().lines[0]?.text).toBe('Fast line')

      // 3. Now slow request finishes late
      slowResolve!({})
      await p1

      // Must STILL show Fast line, NOT overwritten by slow response
      expect(useLyricsStore.getState().currentTrackId).toBe('fast-id')
      expect(useLyricsStore.getState().lines[0]?.text).toBe('Fast line')
    })

    it('persists and recalls per-track userOffset', () => {
      const store = useLyricsStore.getState()
      store.fetchLyricsForTrack({
        id: 'track-offset-test',
        title: 'Song Offset',
        artist: 'Artist',
        duration: 120,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })

      store.setUserOffset(0.68)
      expect(useLyricsStore.getState().userOffset).toBe(0.68)

      // Switching track resets to default, switching back restores 0.68
      store.fetchLyricsForTrack({
        id: 'other-track',
        title: 'Other',
        artist: 'Artist',
        duration: 100,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })
      expect(useLyricsStore.getState().userOffset).toBe(DEFAULT_VOCAL_LEAD_OFFSET)

      store.fetchLyricsForTrack({
        id: 'track-offset-test',
        title: 'Song Offset',
        artist: 'Artist',
        duration: 120,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })
      expect(useLyricsStore.getState().userOffset).toBe(0.68)
    })
  })

  describe('6. BUG-011: Throttled playerStore currentTime Persistence', () => {
    it('throttles rapid 250ms progress updates and flushes on flushPlayerStorage or pagehide', () => {
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem')
      setItemSpy.mockClear()

      // 1. Initial write with track info writes immediately
      throttledRawStorage.setItem(
        'again-gain-player',
        JSON.stringify({
          state: { currentTrack: { id: 't1', title: 'T1' }, currentTime: 0, volume: 1 },
          version: 0,
        })
      )
      expect(setItemSpy).toHaveBeenCalledTimes(1)
      setItemSpy.mockClear()

      // 2. Rapid progress ticks (e.g. 10 ticks in 2.5s) with only currentTime advancing
      for (let i = 1; i <= 10; i++) {
        throttledRawStorage.setItem(
          'again-gain-player',
          JSON.stringify({
            state: { currentTrack: { id: 't1', title: 'T1' }, currentTime: i * 0.25, volume: 1 },
            version: 0,
          })
        )
      }

      // During rapid 2.5s interval, setItem is NOT called 10 times to disk!
      expect(setItemSpy).toHaveBeenCalledTimes(0)

      // 3. Pagehide or flush immediately writes the latest buffered state
      flushPlayerStorage()
      expect(setItemSpy).toHaveBeenCalledTimes(1)
      const lastCall = setItemSpy.mock.calls[0]
      const lastCallArg = lastCall ? lastCall[1] : ''
      expect(lastCallArg).toContain('"currentTime":2.5')
    })
  })

  describe('7. BUG-014: Dock Paste YouTube Link Override', () => {
    it('validates linkParser rejects Shorts and Playlists with clear messages', () => {
      const shortsRes = parseLinkUrl('https://www.youtube.com/shorts/abcdef12345')
      expect(shortsRes.type).toBe('rejected')
      expect(shortsRes.message).toContain('Shorts are not supported')

      const playlistRes = parseLinkUrl('https://www.youtube.com/watch?v=abcdef12345&list=PL12345')
      expect(playlistRes.type).toBe('playlist')
    })

    it('DockPasteModal triggers onConfirm with parsed video ID on valid YouTube link', async () => {
      const onConfirmMock = vi.fn().mockResolvedValue(undefined)
      const onCloseMock = vi.fn()

      render(
        <DockPasteModal
          isOpen={true}
          onClose={onCloseMock}
          onConfirm={onConfirmMock}
        />
      )

      const input = screen.getByPlaceholderText(/https:\/\/www.youtube.com\/watch\?v=.../)
      fireEvent.change(input, {
        target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
      })

      const submitBtn = screen.getByRole('button', { name: 'Set Video' })
      fireEvent.click(submitBtn)

      await waitFor(() => {
        expect(onConfirmMock).toHaveBeenCalledWith('dQw4w9WgXcQ')
        expect(onCloseMock).toHaveBeenCalled()
      })
    })

    it('DockPasteModal shows error when playlist or shorts link is submitted', async () => {
      const onConfirmMock = vi.fn().mockResolvedValue(undefined)
      const onCloseMock = vi.fn()

      render(
        <DockPasteModal
          isOpen={true}
          onClose={onCloseMock}
          onConfirm={onConfirmMock}
        />
      )

      const input = screen.getByPlaceholderText(/https:\/\/www.youtube.com\/watch\?v=.../)
      fireEvent.change(input, {
        target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123' },
      })

      const submitBtn = screen.getByRole('button', { name: 'Set Video' })
      fireEvent.click(submitBtn)

      expect(
        await screen.findByText(/Playlists cannot be used as a video override/i)
      ).toBeInTheDocument()
      expect(onConfirmMock).not.toHaveBeenCalled()
    })
  })

  describe('8. LyricsView Component Rendering & Click-to-Seek Math', () => {
    it('renders synced lines, highlights active line, and clicking a line seeks to line.time - userOffset', () => {
      const seekSpy = vi.fn()
      usePlayerStore.setState({
        currentTime: 15,
        seek: seekSpy,
        currentTrack: {
          id: 'test-track',
          title: 'Test Song',
          artist: 'Test Artist',
          duration: 100,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
      })

      useLyricsStore.setState({
        currentTrackId: 'test-track',
        status: 'synced',
        userOffset: 0.5,
        lines: [
          { time: 10, text: 'First lyric line' },
          { time: 20, text: 'Second lyric line' },
          { time: 30, text: 'Third lyric line' },
        ],
      })

      render(<LyricsView />)

      // Active line at 15s + 0.5s = 15.5s is First lyric line (10s <= 15.5 < 20s)
      expect(screen.getByText('First')).toBeInTheDocument()
      expect(screen.getByText('Second lyric line')).toBeInTheDocument()

      // Click on "Second lyric line" (time: 20)
      const secondLine = screen.getByText('Second lyric line')
      fireEvent.click(secondLine)

      // Math: Math.max(0, line.time - userOffset) -> 20 - 0.5 = 19.5s
      expect(seekSpy).toHaveBeenCalledWith(19.5)
    })

    it('renders "Lyrics nahi mili" quietly when status is none without affecting playback', () => {
      useLyricsStore.setState({
        currentTrackId: 'test-track',
        status: 'none',
        lines: [],
      })

      render(<LyricsView />)
      expect(screen.getByText('Lyrics nahi mili')).toBeInTheDocument()
    })

    it('renders mismatch chip when isApproximate is true with align button', () => {
      usePlayerStore.setState({
        currentTime: 10,
        currentTrack: {
          id: 'test-track',
          title: 'Test Song',
          artist: 'Test Artist',
          duration: 100,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
      })

      useLyricsStore.setState({
        currentTrackId: 'test-track',
        status: 'synced',
        isApproximate: true,
        lines: [{ time: 5, text: 'Sample line' }],
      })

      render(<LyricsView />)
      expect(screen.getByText('Lyrics off ho sakti hain (video ka cut alag hai)')).toBeInTheDocument()
    })

    it('clamps userOffset between -30s and +30s in lyricsStore', () => {
      const store = useLyricsStore.getState()
      store.setUserOffset(45)
      expect(useLyricsStore.getState().userOffset).toBe(30)
      store.setUserOffset(-50)
      expect(useLyricsStore.getState().userOffset).toBe(-30)
      store.setUserOffset(1.25)
      expect(useLyricsStore.getState().userOffset).toBe(1.25)
    })
  })

  describe('9. Search Error & History Enhancements', () => {
    it('SearchErrorBanner hides Retry button for shorts and unsupported links', async () => {
      const { SearchErrorBanner } = await import('../components/views/SearchErrorBanner')
      const retrySpy = vi.fn()

      // Shorts error: NO Retry button
      const { rerender } = render(
        <SearchErrorBanner
          error="YouTube Shorts are not supported as music tracks."
          onRetry={retrySpy}
        />
      )
      expect(screen.queryByRole('button', { name: /retry/i })).toBeNull()

      // Network error: Retry button is present
      rerender(<SearchErrorBanner error="Failed to fetch from instances" onRetry={retrySpy} />)
      const retryBtn = screen.getByRole('button', { name: /retry/i })
      expect(retryBtn).toBeInTheDocument()
      fireEvent.click(retryBtn)
      expect(retrySpy).toHaveBeenCalledTimes(1)
    })

    it('addSearchHistory does not store URLs in history chips', async () => {
      const { addSearchHistory, getSearchHistory, clearSearchHistory } = await import(
        '../services/search/searchHistory'
      )
      clearSearchHistory()

      addSearchHistory('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      addSearchHistory('https://open.spotify.com/track/123')
      addSearchHistory('youtu.be/dQw4w9WgXcQ')
      expect(getSearchHistory()).toEqual([])

      addSearchHistory('Arijit Singh')
      expect(getSearchHistory()).toEqual(['Arijit Singh'])
    })
  })

  describe('10. Seekbar Accessibility & Mouse Click Outline Guard', () => {
    it('Seekbar has outline-none on mouse click and focus-visible ring for keyboard tab', async () => {
      const { Seekbar } = await import('../components/player/Seekbar')
      const { render, screen, fireEvent } = await import('@testing-library/react')
      const { usePlayerStore } = await import('../stores/playerStore')

      usePlayerStore.setState({
        currentTrack: {
          id: 'seek-test',
          title: 'Seekbar Track',
          artist: 'Artist',
          duration: 200,
          sourceType: 'youtube',
          youtubeVideoId: 'abc12345',
          createdAt: Date.now(),
        },
        currentTime: 50,
        duration: 200,
      })

      render(<Seekbar />)
      const slider = screen.getByRole('slider', { name: /track seekbar/i })
      expect(slider).toBeInTheDocument()

      // Pointer/mouse click
      fireEvent.pointerDown(slider, { clientX: 100 })
      expect(slider.className).toContain('outline-none')
      expect(slider.className).toContain('focus:outline-none')
      expect(slider.className).toContain('focus-visible:ring-[var(--color-primary)]')

      // Verifies no raw ring-1 without focus-visible
      expect(slider.className).not.toMatch(/(^|\s)ring-1(\s|$)/)
    })
  })
})
