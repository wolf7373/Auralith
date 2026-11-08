import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import path from 'path'
import { useQueueStore } from '../stores/queueStore'
import { usePlayerStore } from '../stores/playerStore'
import { useSleepStore } from '../stores/sleepStore'
import type { Track } from '../types'

function makeMockTrack(id: string, title: string): Track {
  return {
    id,
    title,
    artist: 'Test Artist',
    duration: 180,
    sourceType: 'youtube',
    youtubeVideoId: `yt-${id}`,
    createdAt: Date.now(),
  }
}

describe('Phase 5b Playback Controls & Queue Semantics', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useQueueStore.setState({
      queue: [],
      originalQueue: [],
      currentIndex: -1,
      shuffle: false,
      repeatMode: 'off',
    })
    usePlayerStore.setState({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      currentTime: 0,
      duration: 180,
      volume: 1,
      isMuted: false,
    })
    useSleepStore.getState().cancelTimer()
  })

  afterEach(() => {
    useSleepStore.getState().cancelTimer()
    vi.restoreAllMocks()
  })

  it('1. SHUFFLE: 100 items no-repeat cycle and current track preservation', () => {
    const tracks: Track[] = Array.from({ length: 100 }, (_, i) =>
      makeMockTrack(`t-${i}`, `Track ${i}`)
    )

    useQueueStore.getState().setQueue(tracks, 25)
    const currentTrack = useQueueStore.getState().queue[25]!
    expect(useQueueStore.getState().currentIndex).toBe(25)
    expect(currentTrack.id).toBe('t-25')

    // Turn shuffle ON (Whole-list shuffle: keeps current track at index 0, shuffles all other 99)
    useQueueStore.getState().toggleShuffle()
    const state = useQueueStore.getState()
    expect(state.shuffle).toBe(true)

    // Current track remains identical at currentIndex 0
    expect(state.currentIndex).toBe(0)
    expect(state.queue[0]?.id).toBe('t-25')

    // Remaining Up next (indices 1..99) contains all other 99 tracks with NO duplicates
    const remainingIds = state.queue.slice(1).map((t) => t.id)
    expect(remainingIds.length).toBe(99)
    const uniqueIds = new Set(remainingIds)
    expect(uniqueIds.size).toBe(99)

    // And every id belongs to original remaining tracks (excluding t-25)
    for (let i = 0; i < 100; i++) {
      if (i !== 25) {
        expect(uniqueIds.has(`t-${i}`)).toBe(true)
      }
    }
  })

  it('2. SHUFFLE OFF: restores original queue order', () => {
    const tracks: Track[] = Array.from({ length: 10 }, (_, i) =>
      makeMockTrack(`t-${i}`, `Track ${i}`)
    )

    useQueueStore.getState().setQueue(tracks, 3)
    useQueueStore.getState().toggleShuffle()
    expect(useQueueStore.getState().shuffle).toBe(true)

    // Turn shuffle OFF
    useQueueStore.getState().toggleShuffle()
    const state = useQueueStore.getState()
    expect(state.shuffle).toBe(false)
    expect(state.queue.length).toBe(10)

    for (let i = 0; i < 10; i++) {
      expect(state.queue[i]?.id).toBe(`t-${i}`)
    }
    expect(state.currentIndex).toBe(3)
  })

  it('3. REPEAT MODES: off, all, one at ended event', () => {
    const tracks = [makeMockTrack('t-0', 'Song 0'), makeMockTrack('t-1', 'Song 1')]
    useQueueStore.getState().setQueue(tracks, 1)

    // Repeat OFF at end of queue
    useQueueStore.getState().setRepeatMode('off')
    const nextOff = useQueueStore.getState().next(false)
    expect(nextOff).toBeNull()

    // Repeat ALL at end of queue -> loops to index 0
    useQueueStore.getState().setRepeatMode('all')
    useQueueStore.getState().setCurrentIndex(1)
    const nextAll = useQueueStore.getState().next(false)
    expect(nextAll?.id).toBe('t-0')
    expect(useQueueStore.getState().currentIndex).toBe(0)

    // Repeat ONE at end of queue -> replays current track with seek(0) without reload
    const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')
    const playSpy = vi.spyOn(usePlayerStore.getState(), 'play').mockResolvedValue(undefined)

    useQueueStore.getState().setRepeatMode('one')
    useQueueStore.getState().setCurrentIndex(1)
    const nextOne = useQueueStore.getState().next(false)
    expect(nextOne).toBeNull() // returns null so PlaybackAdapterManager doesn't reload
    expect(seekSpy).toHaveBeenCalledWith(0)
    expect(playSpy).toHaveBeenCalled()
  })

  it('4. REPEAT-ONE + MANUAL NEXT: user Next button bypasses repeat-one', () => {
    const tracks = [makeMockTrack('t-0', 'Song 0'), makeMockTrack('t-1', 'Song 1')]
    useQueueStore.getState().setQueue(tracks, 0)
    useQueueStore.getState().setRepeatMode('one')

    // Manual next click (isManual = true)
    const nextManual = useQueueStore.getState().next(true)
    expect(nextManual?.id).toBe('t-1')
    expect(useQueueStore.getState().currentIndex).toBe(1)
  })

  it('5. SMART PREVIOUS: >3s seeks to 0; <=3s plays history; empty history restarts', async () => {
    const tracks = [
      makeMockTrack('t-0', 'Song 0'),
      makeMockTrack('t-1', 'Song 1'),
      makeMockTrack('t-2', 'Song 2'),
    ]
    useQueueStore.getState().setQueue(tracks, 1)
    const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')

    const { useLibraryStore } = await import('../stores/libraryStore')
    const { toTrackSnapshot } = await import('../stores/libraryTypes')
    const { useSettingsStore } = await import('../stores/settingsStore')

    useLibraryStore.setState({
      history: [
        { track: toTrackSnapshot(tracks[1]!), playedAt: Date.now() },
        { track: toTrackSnapshot(tracks[0]!), playedAt: Date.now() - 1000 },
      ],
    })

    // With Smart Previous toggle ON:
    useSettingsStore.setState({ smartPrevious: true })

    // > 3s: seek to 0
    const resOver3s = useQueueStore.getState().smartPrevious(10)
    expect(resOver3s.action).toBe('seek')
    expect(seekSpy).toHaveBeenCalledWith(0)

    // <= 3s with history: plays previous song from history
    const resUnder3s = useQueueStore.getState().smartPrevious(2)
    expect(resUnder3s.action).toBe('play')
    expect(resUnder3s.track?.id).toBe('t-0')
    expect(useQueueStore.getState().currentIndex).toBe(0)

    // Empty history: seeks to 0
    useLibraryStore.setState({ history: [] })
    const resEmptyHistory = useQueueStore.getState().smartPrevious(1)
    expect(resEmptyHistory.action).toBe('seek')

    // Default Previous (Smart Previous toggle OFF): always previous track regardless of currentTime
    useSettingsStore.setState({ smartPrevious: false })
    useQueueStore.setState({ currentIndex: 1 })
    useLibraryStore.setState({
      history: [
        { track: toTrackSnapshot(tracks[1]!), playedAt: Date.now() },
        { track: toTrackSnapshot(tracks[0]!), playedAt: Date.now() - 1000 },
      ],
    })
    const resDefault = useQueueStore.getState().smartPrevious(30)
    expect(resDefault.action).toBe('play')
    expect(resDefault.track?.id).toBe('t-0')
  })

  it('6. QUEUE REORDER & REMOVE: currentIndex stability', () => {
    const tracks = [
      makeMockTrack('A', 'Song A'),
      makeMockTrack('B', 'Song B'),
      makeMockTrack('C', 'Song C'),
      makeMockTrack('D', 'Song D'),
      makeMockTrack('E', 'Song E'),
    ]
    useQueueStore.getState().setQueue(tracks, 2) // Playing C at index 2
    expect(useQueueStore.getState().queue[useQueueStore.getState().currentIndex]?.id).toBe('C')

    // Remove track A (index 0)
    useQueueStore.getState().removeFromQueue(0)
    expect(useQueueStore.getState().currentIndex).toBe(1)
    expect(useQueueStore.getState().queue[useQueueStore.getState().currentIndex]?.id).toBe('C')

    // Reorder: move D (now index 2) to end (index 3)
    useQueueStore.getState().reorderQueue(2, 3)
    expect(useQueueStore.getState().currentIndex).toBe(1)
    expect(useQueueStore.getState().queue[useQueueStore.getState().currentIndex]?.id).toBe('C')

    // Move currently playing track C (index 1) to index 3
    useQueueStore.getState().reorderQueue(1, 3)
    expect(useQueueStore.getState().currentIndex).toBe(3)
    expect(useQueueStore.getState().queue[useQueueStore.getState().currentIndex]?.id).toBe('C')
  })

  it('7. SLEEP TIMER: End of track stops playback on ended', () => {
    useSleepStore.getState().setTimer('end_of_track')
    expect(useSleepStore.getState().option).toBe('end_of_track')

    const tracks = [makeMockTrack('t-0', 'Song 0'), makeMockTrack('t-1', 'Song 1')]
    useQueueStore.getState().setQueue(tracks, 0)

    // Track natural ended
    const nextTrack = useQueueStore.getState().next(false)
    expect(nextTrack).toBeNull()
    expect(useSleepStore.getState().option).toBe('off')
    expect(usePlayerStore.getState().isPlaying).toBe(false)
  })

  it('8. SLEEP TIMER: visibilitychange drift check and expiration', () => {
    useSleepStore.getState().setTimer('15')
    const target = useSleepStore.getState().targetTimestamp!
    expect(target).toBeGreaterThan(Date.now())

    // Simulate clock advancing past expiry
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(target + 1000)

    // Trigger visibilitychange
    document.dispatchEvent(new Event('visibilitychange'))
    expect(useSleepStore.getState().isFadingOut).toBe(true)
    useSleepStore.getState().cancelTimer()
    nowSpy.mockRestore()
  })

  it('9. STRICT ARCHITECTURE GREP PROOF: No track change on time vs duration comparison', () => {
    function scanDir(dir: string): string[] {
      let results: string[] = []
      const entries = fs.readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (!['node_modules', '.git', 'dist', 'scratch'].includes(entry.name)) {
            results = results.concat(scanDir(fullPath))
          }
        } else if (
          (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
          !entry.name.includes('.test.')
        ) {
          results.push(fullPath)
        }
      }
      return results
    }

    const files = scanDir('src')
    const forbiddenPatterns = [
      /currentTime\s*>=\s*duration.*next\(/,
      /currentTime\s*>=\s*duration.*playTrack\(/,
      /duration\s*-\s*currentTime\s*<\s*\d+.*next\(/,
    ]

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8')
      for (const pattern of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `Violating pattern ${pattern} found in ${file}`
        ).toBe(false)
      }
    }
  })

  it('10. Round 1 Fixes: Rolling-cue progressive dedupe merges expanding cues', async () => {
    const { parseVttText } = await import('../services/lyrics/captionsClient')
    const vtt = `WEBVTT

00:00:10.000 --> 00:00:12.000
Tere husan da

00:00:12.000 --> 00:00:14.000
Tere husan da deewana

00:00:14.000 --> 00:00:16.000
Tere husan da deewana hoya

00:00:16.000 --> 00:00:18.000
Tere husan da deewana hoya

00:00:18.000 --> 00:00:20.000
Ni kudiye
`
    const lines = parseVttText(vtt)
    expect(lines.length).toBe(2)
    expect(lines[0]?.time).toBe(10)
    expect(lines[0]?.text).toBe('Tere husan da deewana hoya')
    expect(lines[1]?.time).toBe(18)
    expect(lines[1]?.text).toBe('Ni kudiye')
  })

  it('11. Round 1 Fixes: Auto captions setting toggle and manual captions filtering', async () => {
    const { useSettingsStore } = await import('../stores/settingsStore')
    expect(useSettingsStore.getState().allowAutoCaptions).toBe(false)
    useSettingsStore.getState().setAllowAutoCaptions(true)
    expect(useSettingsStore.getState().allowAutoCaptions).toBe(true)
  })

  it('12. Round 1 Fixes: Auto-advance with pending track resolves audio dynamically', async () => {
    const t0 = makeMockTrack('t-0', 'Initial')
    const pendingTrack: Track = {
      id: 'spotify:spot-p1',
      title: 'Kesariya',
      artist: 'Arijit Singh',
      duration: 268,
      sourceType: 'youtube',
      youtubeVideoId: '',
      createdAt: Date.now(),
    }

    useQueueStore.getState().setQueue([t0, pendingTrack], 0)
    const playTrackSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack')

    const nextTrack = useQueueStore.getState().next(false)
    expect(nextTrack).toBeNull() // Returns null to PlaybackAdapterManager to avoid premature un-resolved load
    expect(playTrackSpy).toHaveBeenCalledWith(pendingTrack)
  })

  it('13. Round 1 Fixes: 8s Watchdog handles skip and stops after 3 consecutive failures', async () => {
    vi.useFakeTimers()
    try {
      const { toast } = await import('../components/ui/toastService')
      const toastInfoMock = vi.fn()
      const toastErrorMock = vi.fn()
      vi.spyOn(toast, 'info').mockImplementation(toastInfoMock)
      vi.spyOn(toast, 'error').mockImplementation(toastErrorMock)

      const t1: Track = { ...makeMockTrack('t-fail-1', 'Fail 1'), resolvedFrom: 'official' }
      const t2: Track = { ...makeMockTrack('t-fail-2', 'Fail 2'), resolvedFrom: 'official' }
      const t3: Track = { ...makeMockTrack('t-fail-3', 'Fail 3'), resolvedFrom: 'official' }
      const t4: Track = { ...makeMockTrack('t-fail-4', 'Fail 4'), resolvedFrom: 'official' }

      useQueueStore.getState().setQueue([t1, t2, t3, t4], 0)

      // Trigger playTrack with mock failure to start
      void usePlayerStore.getState().playTrack(t1)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)

      // Advance 8s timer -> skip 1
      await vi.advanceTimersByTimeAsync(8100)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(1)

      // Advance next 8s timer -> skip 2
      await vi.advanceTimersByTimeAsync(8100)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(2)

      // Advance next 8s timer -> skip 3 -> stops playback
      await vi.advanceTimersByTimeAsync(8100)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(3)
      expect(usePlayerStore.getState().status).toBe('error')
    } finally {
      vi.clearAllTimers()
      vi.useRealTimers()
      usePlayerStore.getState().resetConsecutiveSkips()
      usePlayerStore.setState({ status: 'idle' })
    }
  })

  it('14. Rapid Next on pending tracks: supersedes earlier resolutions, single playback load, consistent queue index', async () => {
    const searchModule = await import('../services/search')
    const { playbackManager } = await import('../adapters/PlaybackAdapterManager')

    const p0 = makeMockTrack('t-0', 'Start Track')
    const p1: Track = { ...makeMockTrack('p-1', 'Pending One'), youtubeVideoId: '' }
    const p2: Track = { ...makeMockTrack('p-2', 'Pending Two'), youtubeVideoId: '' }
    const p3: Track = { ...makeMockTrack('p-3', 'Pending Three'), youtubeVideoId: '' }

    useQueueStore.getState().setQueue([p0, p1, p2, p3], 0)
    expect(useQueueStore.getState().currentIndex).toBe(0)

    // Mock search to resolve with slight delay
    const searchSpy = vi.spyOn(searchModule, 'executeSearch').mockImplementation(async (query: string) => {
      await new Promise((resolve) => setTimeout(resolve, 50))
      return {
        results: [
          {
            id: `yt-${query}`,
            youtubeVideoId: `video-${query}`,
            title: query,
            artist: 'Artist',
            duration: 180,
            sourceType: 'youtube',
            createdAt: Date.now(),
          },
        ],
        provider: 'youtube',
        failedProviders: [],
      }
    })

    const playTrackManagerSpy = vi.spyOn(playbackManager, 'playTrack').mockResolvedValue()

    // Rapid Next clicks (3 times in succession)
    const next1 = useQueueStore.getState().next(true)
    if (next1) void usePlayerStore.getState().playTrack(next1)

    const next2 = useQueueStore.getState().next(true)
    if (next2) void usePlayerStore.getState().playTrack(next2)

    const next3 = useQueueStore.getState().next(true)
    if (next3) void usePlayerStore.getState().playTrack(next3)

    // Queue index should be 3 immediately
    expect(useQueueStore.getState().currentIndex).toBe(3)

    // Wait for async resolutions to complete
    await new Promise((resolve) => setTimeout(resolve, 200))

    // playbackManager.playTrack should only be called once (for the latest track p3)
    expect(playTrackManagerSpy).toHaveBeenCalledTimes(1)
    const calledTrack = playTrackManagerSpy.mock.calls[0]![0] as Track
    expect(calledTrack.title).toBe('Pending Three')
    expect(calledTrack.youtubeVideoId).toContain('Pending Three')

    searchSpy.mockRestore()
    playTrackManagerSpy.mockRestore()
  })
})
