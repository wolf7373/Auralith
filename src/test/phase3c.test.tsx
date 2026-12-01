import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Seekbar } from '../components/player/Seekbar'
import { Dock } from '../components/dock/Dock'
import { NowPlayingDrawer } from '../components/player/NowPlayingDrawer'
import { Queue } from '../components/player/Queue'
import { Sidebar } from '../components/sidebar/Sidebar'
import { SettingsView } from '../components/views/SettingsView'
import { QuickPlaySection } from '../components/views/QuickPlaySection'
import { LyricsView } from '../components/player/LyricsView'
import { TrackArtwork } from '../components/player/TrackArtwork'
import { PlayerBar } from '../components/player/PlayerBar'
import { getTrackArtwork } from '../utils/trackArtwork'
import { YouTubeAdapter } from '../adapters/YouTubeAdapter'
import {
  fetchYouTubeMeta,
  clearYouTubeMetaCache,
  fetchAndApplyYouTubeMeta,
} from '../services/metadata/youtubeOEmbed'
import { usePlayerStore } from '../stores/playerStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useQueueStore } from '../stores/queueStore'
import { useUIStore } from '../stores/uiStore'
import { useLyricsStore } from '../stores/lyricsStore'
import type { Track } from '../types'

describe('Phase 3c Design Integration Tests', () => {
  const dummyTrack: Track = {
    id: 'test-track-1',
    title: 'Design Flow',
    artist: 'Antigravity Sound',
    duration: 180,
    sourceType: 'youtube',
    youtubeVideoId: '8UVNT4wvIGY',
    thumbnailUrl: 'https://i.ytimg.com/vi/8UVNT4wvIGY/hqdefault.jpg',
    createdAt: Date.now(),
  }

  beforeEach(() => {
    useUIStore.setState({ activeTab: 'home', performanceTier: 'high' })
    usePlayerStore.setState({
      currentTrack: dummyTrack,
      status: 'idle',
      isPlaying: false,
      currentTime: 30,
      duration: 180,
      volume: 1,
      isMuted: false,
    })
    useLibraryStore.setState({
      playlists: [],
      likedTrackIds: [],
      localTracks: [],
    })
    useQueueStore.setState({
      queue: [dummyTrack],
      currentIndex: 0,
      repeatMode: 'off',
      shuffle: false,
    })
  })

  // 1. Seekbar keyboard navigation
  it('handles Seekbar keyboard navigation and commits seek on release', () => {
    const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')

    render(<Seekbar />)
    const slider = screen.getByRole('slider')
    expect(slider).toBeInTheDocument()

    // Test ArrowRight key down (30 + 5 = 35)
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(seekSpy).toHaveBeenLastCalledWith(35)

    // Test ArrowLeft key down (35 - 5 = 30)
    fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    expect(seekSpy).toHaveBeenLastCalledWith(30)

    // Test Home key
    fireEvent.keyDown(slider, { key: 'Home' })
    expect(seekSpy).toHaveBeenLastCalledWith(0)

    // Test End key
    fireEvent.keyDown(slider, { key: 'End' })
    expect(seekSpy).toHaveBeenLastCalledWith(180)
  })

  // 2. Video toggle in Dock changes between video container and album art
  it('switches between video mode and album art in Dock', () => {
    const toggleVideoMode = vi.fn()

    // Render with video mode FALSE -> shows album art
    const { rerender } = render(<Dock isVideoMode={false} onToggleVideoMode={toggleVideoMode} />)
    const anchor = screen.getByTestId('dock-anchor')
    expect(anchor.querySelector('img')).toBeInTheDocument()
    expect(screen.getAllByText('NOW PLAYING').length).toBeGreaterThan(0)

    // When no track is playing -> shows NOTHING PLAYING
    act(() => {
      usePlayerStore.setState({ currentTrack: null })
    })
    rerender(<Dock isVideoMode={false} onToggleVideoMode={toggleVideoMode} />)
    expect(screen.getByText('NOTHING PLAYING')).toBeInTheDocument()

    // Restore track and toggle video
    act(() => {
      usePlayerStore.setState({ currentTrack: dummyTrack })
    })
    rerender(<Dock isVideoMode={true} onToggleVideoMode={toggleVideoMode} />)
    expect(screen.getByText('VIDEO ACTIVE')).toBeInTheDocument()
    expect(anchor.querySelector('img')).toBeNull()
    expect(screen.getByTestId('dock-anchor')).toBeInTheDocument()
  })

  // 3. Heart toggle in NowPlayingDrawer updates libraryStore.likedTrackIds
  it('toggles liked state in libraryStore when heart button is clicked in NowPlayingDrawer', () => {
    render(
      <NowPlayingDrawer
        open={true}
        onOpenChange={vi.fn()}
        isVideoMode={false}
        onToggleVideoMode={vi.fn()}
      />
    )

    const heartBtn = screen.getByRole('button', { name: 'Add Design Flow to liked songs' })
    expect(heartBtn).toBeInTheDocument()

    // Click heart to like
    act(() => {
      fireEvent.click(heartBtn)
    })
    expect(useLibraryStore.getState().likedTrackIds).toContain('test-track-1')

    // Click heart again to unlike
    act(() => {
      fireEvent.click(heartBtn)
    })
    expect(useLibraryStore.getState().likedTrackIds).not.toContain('test-track-1')
  })

  // 4. Queue component renders Up next / History tabs and lists tracks
  it('renders Queue with Up next and History tabs', () => {
    const nextTrack: Track = {
      id: 'test-track-2',
      title: 'Next Journey',
      artist: 'Antigravity Sound',
      duration: 210,
      sourceType: 'youtube',
      createdAt: Date.now(),
    }

    useQueueStore.setState({
      queue: [dummyTrack, nextTrack],
      currentIndex: 0,
    })

    render(<Queue />)

    expect(screen.getByText('Queue')).toBeInTheDocument()
    expect(screen.getByText('Up next (1)')).toBeInTheDocument()
    expect(screen.getByText('History (0)')).toBeInTheDocument()
    expect(screen.getByText('NOW PLAYING')).toBeInTheDocument()
    expect(screen.getByText('Design Flow')).toBeInTheDocument()
    expect(screen.getByText('Next Journey')).toBeInTheDocument()

    // Switch to History tab
    const historyTab = screen.getByText('History (0)')
    fireEvent.click(historyTab)
    expect(screen.getByText(/No previous tracks played/i)).toBeInTheDocument()
  })

  // 5. Sidebar active state binds synchronously to single CSS class, even across 10 rapid switches
  it('ensures sidebar active state is synchronously bound to CSS class without sliding glitches', () => {
    render(<Sidebar />)

    const tabs = ['home', 'search', 'library', 'settings'] as const

    // Rapidly cycle tabs 10 times
    for (let cycle = 0; cycle < 10; cycle++) {
      const targetTab = tabs[cycle % tabs.length]!
      act(() => {
        useUIStore.getState().setActiveTab(targetTab)
      })

      // Check active item has active class
      const targetButton = screen.getByRole('button', { name: new RegExp(targetTab, 'i') })
      expect(targetButton.className).toContain('bg-[var(--color-primary-tint)]')

      // Check other buttons do NOT have active class
      tabs.forEach((otherTab) => {
        if (otherTab !== targetTab) {
          const otherButton = screen.getByRole('button', { name: new RegExp(otherTab, 'i') })
          expect(otherButton.className).not.toContain('bg-[var(--color-primary-tint)]')
        }
      })
    }
  })

  // 6. SettingsView renders and updates performance tier in store and dataset
  it('renders SettingsView and updates performanceTier in store and document dataset', () => {
    render(<SettingsView />)

    expect(screen.getByText('Settings')).toBeInTheDocument()
    expect(screen.getByText('Appearance & Performance')).toBeInTheDocument()

    // Click Low tier
    const lowBtn = screen.getByText('Low').closest('button')!
    act(() => {
      fireEvent.click(lowBtn)
    })
    expect(useUIStore.getState().performanceTier).toBe('low')
    expect(document.documentElement.dataset.tier).toBe('low')

    // Click High tier
    const highBtn = screen.getByText('High').closest('button')!
    act(() => {
      fireEvent.click(highBtn)
    })
    expect(useUIStore.getState().performanceTier).toBe('high')
    expect(document.documentElement.dataset.tier).toBe('high')
  })

  // 7. "+ Queue" button adds tracks to queueStore
  it('adds track to queueStore when + Queue button is clicked', () => {
    const handlePlay = vi.fn().mockResolvedValue(undefined)
    useQueueStore.setState({ queue: [], currentIndex: -1 })

    render(<QuickPlaySection onPlayTrack={handlePlay} playerError={null} />)

    // Add first sample track to queue
    const sampleQueueButtons = screen.getAllByRole('button', { name: /Queue/i })
    expect(sampleQueueButtons.length).toBeGreaterThan(0)

    act(() => {
      fireEvent.click(sampleQueueButtons[1]!) // First sample card queue button
    })

    const queueState = useQueueStore.getState().queue
    expect(queueState.length).toBe(1)
    expect(queueState[0]?.title).toBe('Somebody That I Used To Know')
  })

  // 8. Lyrics empty state renders honest empty state without fake lyrics
  it('renders honest lyrics empty state and contains no dummy lyric lines', () => {
    useLyricsStore.setState({
      currentTrackId: dummyTrack.id,
      status: 'none',
      lines: [],
    })
    render(<LyricsView showHeader />)

    expect(screen.getByText('Lyrics nahi mili')).toBeInTheDocument()
    expect(screen.queryByText(/Previous lyric line/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Active lyric line/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Next lyric line/i)).not.toBeInTheDocument()
  })

  // 9. TrackArtwork key badalne par naya src leta hai
  it('TrackArtwork key badalne par naya src leta hai aur state reset karta hai', () => {
    const trackA: Track = {
      ...dummyTrack,
      id: 'track-a',
      thumbnailUrl: 'https://example.com/art-a.jpg',
      youtubeVideoId: undefined,
    }
    const trackB: Track = {
      ...dummyTrack,
      id: 'track-b',
      thumbnailUrl: 'https://example.com/art-b.jpg',
      youtubeVideoId: undefined,
    }

    const { rerender } = render(<TrackArtwork key={trackA.id} track={trackA} alt="Art" />)
    const imgA = screen.getByRole('img') as HTMLImageElement
    expect(imgA.src).toContain('art-a.jpg')

    rerender(<TrackArtwork key={trackB.id} track={trackB} alt="Art" />)
    const imgB = screen.getByRole('img') as HTMLImageElement
    expect(imgB.src).toContain('art-b.jpg')
  })

  // 10. getTrackArtwork video ID se URL banata hai
  it('getTrackArtwork constructs correct YouTube thumbnail URLs from video ID', () => {
    const ytTrack = { youtubeVideoId: 'xvT1jH8B9AM' }
    expect(getTrackArtwork(ytTrack, 'mq')).toBe('https://i.ytimg.com/vi/xvT1jH8B9AM/mqdefault.jpg')
    expect(getTrackArtwork(ytTrack, 'hq720')).toBe('https://i.ytimg.com/vi/xvT1jH8B9AM/hq720.jpg')
    expect(getTrackArtwork(ytTrack, 'hq')).toBe('https://i.ytimg.com/vi/xvT1jH8B9AM/hqdefault.jpg')

    const customTrack = {
      artwork: 'https://cdn.example.com/art.png',
      youtubeVideoId: 'xvT1jH8B9AM',
    }
    expect(getTrackArtwork(customTrack)).toBe('https://cdn.example.com/art.png')
  })

  // 11. onMetadata se title update hota hai aur purani video ID ka metadata ignore hota hai
  it('onMetadata updates title/artist in stores and ignores mismatched/stale video IDs', () => {
    const testTrack: Track = {
      id: 'yt-match-123',
      title: 'Loading title...',
      artist: 'YouTube Stream',
      youtubeVideoId: 'match123',
      sourceType: 'youtube',
      duration: 180,
      createdAt: Date.now(),
    }
    usePlayerStore.setState({ currentTrack: testTrack })
    useQueueStore.setState({ queue: [testTrack], currentIndex: 0 })

    const adapter = new YouTubeAdapter()

    // 1. Send metadata for a different/stale video ID -> must be ignored
    ;(adapter as unknown as { currentTrack: Track }).currentTrack = testTrack
    ;(adapter as unknown as { player: unknown }).player = {
      getVideoData: () => ({
        video_id: 'old-stale-video-999',
        title: 'Stale Song Title',
        author: 'Stale Artist',
      }),
    }

    ;(adapter as unknown as { extractMetadata: () => void }).extractMetadata()

    // Assert stores did NOT update with stale metadata
    expect(usePlayerStore.getState().currentTrack?.title).toBe('Loading title...')
    expect(useQueueStore.getState().queue[0]?.title).toBe('Loading title...')

    // 2. Send metadata with matching video ID -> must update stores
    ;(adapter as unknown as { player: unknown }).player = {
      getVideoData: () => ({
        video_id: 'match123',
        title: 'Real Song Title',
        author: 'Real Artist',
      }),
    }

    ;(adapter as unknown as { extractMetadata: () => void }).extractMetadata()

    expect(usePlayerStore.getState().currentTrack?.title).toBe('Real Song Title')
    expect(usePlayerStore.getState().currentTrack?.artist).toBe('Real Artist')
    expect(useQueueStore.getState().queue[0]?.title).toBe('Real Song Title')
  })

  // 12. PlayerBar thumbnail render karta hai
  it('PlayerBar thumbnail render karta hai jab track ho, aur music icon jab track na ho', () => {
    const { rerender } = render(<PlayerBar isVideoMode={false} onToggleVideoMode={vi.fn()} />)
    const img = screen.getByAltText('Design Flow')
    expect(img).toBeInTheDocument()

    // No track selected -> bar is hidden when no track (Phase 5a fix 1)
    act(() => {
      usePlayerStore.setState({ currentTrack: null })
    })
    rerender(<PlayerBar isVideoMode={false} onToggleVideoMode={vi.fn()} />)
    expect(screen.queryByAltText('Design Flow')).toBeNull()
    expect(screen.queryByText('No Track Selected')).toBeNull()
  })

  // 13. time clamp
  it('clamps Seekbar display time to duration without altering store currentTime or advance logic', () => {
    // Current time exceeds duration (e.g. 185s with duration 180s)
    usePlayerStore.setState({ currentTime: 185, duration: 180 })
    render(<Seekbar />)

    // Formatted display text should be clamped to duration (3:00)
    const displayTimes = screen.getAllByText('3:00')
    expect(displayTimes.length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('3:05')).toBeNull()

    // Store currentTime is strictly preserved
    expect(usePlayerStore.getState().currentTime).toBe(185)
  })

  // 14. fetchYouTubeMeta fetches title & author from YouTube oEmbed endpoint
  it('fetchYouTubeMeta returns title and author from YouTube oEmbed endpoint', async () => {
    clearYouTubeMetaCache()
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        title: 'Lofi Chill Beats to Study to',
        author_name: 'Lofi Girl',
      }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const meta = await fetchYouTubeMeta('jfKfPfyJRdk')
    expect(meta).toEqual({
      title: 'Lofi Chill Beats to Study to',
      author: 'Lofi Girl',
    })
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('jfKfPfyJRdk'),
      expect.objectContaining({ headers: { Accept: 'application/json' } })
    )

    vi.unstubAllGlobals()
  })

  // 15. fetchYouTubeMeta returns null on network fail / 404 / error without throwing
  it('fetchYouTubeMeta returns null safely on error or non-ok response without throwing', async () => {
    clearYouTubeMetaCache()
    const mockFailFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
    })
    vi.stubGlobal('fetch', mockFailFetch)

    const metaFail = await fetchYouTubeMeta('invalid-id')
    expect(metaFail).toBeNull()

    // Mock throwing network error (e.g. CORS block or offline)
    const mockThrowFetch = vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    vi.stubGlobal('fetch', mockThrowFetch)

    const metaError = await fetchYouTubeMeta('network-err-id')
    expect(metaError).toBeNull()

    vi.unstubAllGlobals()
  })

  // 16. fetchYouTubeMeta in-memory cache deduplicates requests
  it('fetchYouTubeMeta caches results in-memory and prevents duplicate fetch calls', async () => {
    clearYouTubeMetaCache()
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        title: 'Cached Beats',
        author_name: 'Cached Artist',
      }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const first = await fetchYouTubeMeta('cacheTestId')
    const second = await fetchYouTubeMeta('cacheTestId')

    expect(first).toEqual(second)
    expect(mockFetch).toHaveBeenCalledTimes(1)

    vi.unstubAllGlobals()
  })

  // 17. fetchAndApplyYouTubeMeta updates stores with matching video ID and applies fallback on failure
  it('fetchAndApplyYouTubeMeta updates matching store tracks and applies safe fallback on error', async () => {
    clearYouTubeMetaCache()
    const currentTrack: Track = {
      id: 'track-live-1',
      title: 'Loading title...',
      artist: 'YouTube Stream',
      youtubeVideoId: 'vid123',
      sourceType: 'youtube',
      duration: 0,
      createdAt: Date.now(),
    }
    const queuedTrack: Track = {
      id: 'track-queue-2',
      title: 'Loading title...',
      artist: 'YouTube Stream',
      youtubeVideoId: 'vid456',
      sourceType: 'youtube',
      duration: 0,
      createdAt: Date.now(),
    }

    usePlayerStore.setState({ currentTrack })
    useQueueStore.setState({ queue: [currentTrack, queuedTrack], currentIndex: 0 })

    // Success response for queuedTrack
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          title: 'Resolved Queued Title',
          author_name: 'Resolved Queued Artist',
        }),
      })
    )

    await fetchAndApplyYouTubeMeta('track-queue-2', 'vid456')

    const updatedQueue = useQueueStore.getState().queue
    expect(updatedQueue[1]?.title).toBe('Resolved Queued Title')
    expect(updatedQueue[1]?.artist).toBe('Resolved Queued Artist')

    // Error response for currentTrack -> fallback
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('CORS blocked')))

    await fetchAndApplyYouTubeMeta('track-live-1', 'vid123')

    const updatedCurrent = usePlayerStore.getState().currentTrack
    expect(updatedCurrent?.title).toBe('YouTube video')
    expect(updatedCurrent?.artist).toBe('YouTube')

    // Stale video ID test: if user already changed tracks, playerStore should NOT be overwritten
    const newTrack: Track = {
      ...currentTrack,
      id: 'track-live-1',
      youtubeVideoId: 'differentVid999',
    }
    usePlayerStore.setState({ currentTrack: newTrack })

    await fetchAndApplyYouTubeMeta('track-live-1', 'vid123')
    expect(usePlayerStore.getState().currentTrack?.youtubeVideoId).toBe('differentVid999')

    vi.unstubAllGlobals()
  })

  // 18. QuickPlaySection integration with async oEmbed title resolution
  it('QuickPlaySection creates track with "Loading title..." and updates on oEmbed resolution', async () => {
    clearYouTubeMetaCache()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          title: 'Fetched Via QuickPlay',
          author_name: 'QuickPlay Artist',
        }),
      })
    )

    const handlePlay = vi.fn().mockImplementation((track: Track) => {
      usePlayerStore.setState({ currentTrack: track })
      return Promise.resolve()
    })
    useQueueStore.setState({ queue: [], currentIndex: -1 })

    render(<QuickPlaySection onPlayTrack={handlePlay} playerError={null} />)

    const input = screen.getByPlaceholderText(/https:\/\/www.youtube.com/i)
    fireEvent.change(input, { target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } })

    const playBtn = screen.getByRole('button', { name: /^Play$/i })
    await act(async () => {
      fireEvent.click(playBtn)
    })

    // Initially started with Loading title...
    expect(handlePlay).toHaveBeenCalled()
    const playedTrack = handlePlay.mock.calls[0]![0] as Track
    expect(playedTrack.title).toBe('Loading title...')

    // Wait for async fetchAndApplyYouTubeMeta to resolve
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(usePlayerStore.getState().currentTrack?.title).toBe('Fetched Via QuickPlay')
    expect(usePlayerStore.getState().currentTrack?.artist).toBe('QuickPlay Artist')

    vi.unstubAllGlobals()
  })

  // 19. Regression: "+ Queue" increases Up next count in Queue component, and updateTrackMeta updates title without removing track
  it('increases Up next count and renders tracks in Queue on + Queue clicks; updateTrackMeta updates title without removing track', async () => {
    useQueueStore.getState().clearQueue()
    usePlayerStore.setState({ currentTrack: null })

    const handlePlay = vi.fn().mockResolvedValue(undefined)
    render(
      <div>
        <QuickPlaySection onPlayTrack={handlePlay} playerError={null} />
        <div data-testid="queue-container">
          <Queue />
        </div>
      </div>
    )

    const queueRoot = screen.getByTestId('queue-container')

    // Initial state: Queue has 0 upcoming tracks
    const upNextTab = within(queueRoot).getByRole('button', { name: /Up next/i })
    expect(upNextTab.textContent).toBe('Up next (0)')
    expect(within(queueRoot).getByText('No upcoming tracks in queue')).toBeInTheDocument()

    // 1. Click Sample Track 1 (+ Queue) -> Gotye
    const sampleQueueButtons = screen.getAllByRole('button', { name: /Queue/i })
    act(() => {
      fireEvent.click(sampleQueueButtons[1]!)
    })
    expect(useQueueStore.getState().queue.length).toBe(1)
    expect(upNextTab.textContent).toBe('Up next (1)')
    expect(within(queueRoot).queryByText('No upcoming tracks in queue')).toBeNull()
    expect(within(queueRoot).getByText('Somebody That I Used To Know')).toBeInTheDocument()

    // 2. Click Sample Track 2 (+ Queue) -> Rick Astley
    act(() => {
      fireEvent.click(sampleQueueButtons[2]!)
    })
    expect(useQueueStore.getState().queue.length).toBe(2)
    expect(upNextTab.textContent).toBe('Up next (2)')
    expect(within(queueRoot).getByText('Never Gonna Give You Up')).toBeInTheDocument()

    // 3. Click Sample Track 3 (+ Queue) -> Resonance
    act(() => {
      fireEvent.click(sampleQueueButtons[3]!)
    })
    expect(useQueueStore.getState().queue.length).toBe(3)
    expect(upNextTab.textContent).toBe('Up next (3)')
    expect(within(queueRoot).getByText('Resonance')).toBeInTheDocument()

    // 4. Add via Quick Play input box (+ Queue) -> 4th track
    const input = screen.getByPlaceholderText(/https:\/\/www.youtube.com/i)
    act(() => {
      fireEvent.change(input, { target: { value: 'https://www.youtube.com/watch?v=customVid123' } })
    })
    const mainQueueBtn = sampleQueueButtons[0]! // First button is the Quick Play section Queue button
    await act(async () => {
      fireEvent.click(mainQueueBtn)
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(useQueueStore.getState().queue.length).toBe(4)
    expect(upNextTab.textContent).toBe('Up next (4)')

    // 5. Test updateTrackMeta: update 4th track's title without removing it
    const queuedTracks = useQueueStore.getState().queue
    const track4Id = queuedTracks[3]!.id
    act(() => {
      useQueueStore.getState().updateTrackMeta(track4Id, {
        title: 'Updated Stream Title',
        artist: 'Updated Artist',
      })
    })

    // Assert track count is preserved, track was not removed, and updated title is rendered in Queue
    expect(useQueueStore.getState().queue.length).toBe(4)
    expect(useQueueStore.getState().queue[3]?.title).toBe('Updated Stream Title')
    expect(upNextTab.textContent).toBe('Up next (4)')
    expect(within(queueRoot).getByText('Updated Stream Title')).toBeInTheDocument()
  })
})
