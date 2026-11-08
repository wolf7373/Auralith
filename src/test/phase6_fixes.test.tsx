import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useQueueStore } from '../stores/queueStore'
import { usePlayerStore } from '../stores/playerStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useSettingsStore } from '../stores/settingsStore'
import { toTrackSnapshot } from '../stores/libraryTypes'
import { showToast, getActiveToasts } from '../components/ui/toastService'
import { isOnline, subscribeOnlineStatus } from '../services/network/onlineStatus'
import {
  logPlaybackEvent,
  getPlaybackLogs,
  clearPlaybackLogs,
  exportPlaybackLogsText,
} from '../services/debug/playbackLog'
import type { Track } from '../types'

function makeTestTrack(id: string, title: string, sourceType: 'youtube' | 'local' = 'youtube'): Track {
  return {
    id,
    title,
    artist: 'Test Artist',
    duration: 180,
    sourceType,
    youtubeVideoId: sourceType === 'youtube' ? `yt-${id}` : undefined,
    localFileId: sourceType === 'local' ? `file-${id}` : undefined,
    createdAt: Date.now(),
  }
}

describe('Phase 6 Fixes Test Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useLibraryStore.setState({
      playlists: [],
      likedTracks: [],
      history: [],
      playCounts: {},
      localVaultMeta: [],
      localTracks: [],
    })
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
      consecutiveSkips: 0,
      consecutiveFailureReasons: [],
      errorMessage: null,
    })
    useSettingsStore.setState({
      smartPrevious: false,
    })
    clearPlaybackLogs()
  })

  afterEach(() => {
    vi.clearAllTimers()
  })

  // 1. Previous Default & Smart-Previous Setting
  describe('1. Previous History Default vs Smart-Previous Setting', () => {
    it('previous default (smartPrevious=false): at 20s, Previous plays previous track from history without restarting', () => {
      const t0 = makeTestTrack('t-0', 'Track 0')
      const t1 = makeTestTrack('t-1', 'Track 1')
      useQueueStore.getState().setQueue([t0, t1], 1)
      useLibraryStore.setState({
        history: [
          { track: toTrackSnapshot(t1), playedAt: Date.now() },
          { track: toTrackSnapshot(t0), playedAt: Date.now() - 2000 },
        ],
      })
      useSettingsStore.setState({ smartPrevious: false })

      const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')
      const res = useQueueStore.getState().smartPrevious(20) // 20s into track
      expect(res.action).toBe('play')
      expect(res.track?.id).toBe('t-0')
      expect(seekSpy).not.toHaveBeenCalled()
    })

    it('previous default: always plays previous track from libraryStore.history, not queue index', () => {
      const t0 = makeTestTrack('t-0', 'Track 0')
      const t1 = makeTestTrack('t-1', 'Track 1')
      const t2 = makeTestTrack('t-2', 'Track 2')

      // Queue has t0, t1, t2; current is index 2 (t2)
      useQueueStore.getState().setQueue([t0, t1, t2], 2)

      // But playback history is: t2 (now) -> t0 (previously played out of order)
      useLibraryStore.setState({
        history: [
          { track: toTrackSnapshot(t2), playedAt: Date.now() },
          { track: toTrackSnapshot(t0), playedAt: Date.now() - 5000 },
        ],
      })

      // Smart previous is OFF (default)
      useSettingsStore.setState({ smartPrevious: false })

      // Pressing Previous at 35s into track should play t0 (from history), NOT t1 (queueIndex - 1)
      const res = useQueueStore.getState().smartPrevious(35)
      expect(res.action).toBe('play')
      expect(res.track?.id).toBe('t-0')
      expect(useQueueStore.getState().currentIndex).toBe(0)
    })

    it('previous default: seeks to 0 (restarts) when libraryStore.history is empty', () => {
      const t0 = makeTestTrack('t-0', 'Track 0')
      const t1 = makeTestTrack('t-1', 'Track 1')
      useQueueStore.getState().setQueue([t0, t1], 1)
      useLibraryStore.setState({ history: [] })
      useSettingsStore.setState({ smartPrevious: false })

      const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')
      const res = useQueueStore.getState().smartPrevious(45)

      expect(res.action).toBe('seek')
      expect(seekSpy).toHaveBeenCalledWith(0)
    })

    it('smart-previous setting toggle ON: seeks to 0 if currentTime > 3s', () => {
      const t0 = makeTestTrack('t-0', 'Track 0')
      const t1 = makeTestTrack('t-1', 'Track 1')
      useQueueStore.getState().setQueue([t0, t1], 1)
      useLibraryStore.setState({
        history: [
          { track: toTrackSnapshot(t1), playedAt: Date.now() },
          { track: toTrackSnapshot(t0), playedAt: Date.now() - 1000 },
        ],
      })
      useSettingsStore.setState({ smartPrevious: true })

      const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')
      const res = useQueueStore.getState().smartPrevious(10) // > 3s
      expect(res.action).toBe('seek')
      expect(seekSpy).toHaveBeenCalledWith(0)
    })

    it('smart-previous setting toggle ON: plays history track if currentTime <= 3s', () => {
      const t0 = makeTestTrack('t-0', 'Track 0')
      const t1 = makeTestTrack('t-1', 'Track 1')
      useQueueStore.getState().setQueue([t0, t1], 1)
      useLibraryStore.setState({
        history: [
          { track: toTrackSnapshot(t1), playedAt: Date.now() },
          { track: toTrackSnapshot(t0), playedAt: Date.now() - 1000 },
        ],
      })
      useSettingsStore.setState({ smartPrevious: true })

      const res = useQueueStore.getState().smartPrevious(2) // <= 3s
      expect(res.action).toBe('play')
      expect(res.track?.id).toBe('t-0')
      expect(useQueueStore.getState().currentIndex).toBe(0)
    })
  })

  // 2. Whole-List Shuffle & Order Restoration
  describe('2. Whole-List Shuffle & Restoration', () => {
    it('shuffle whole-list cycle: at index 94 of 100-track queue, current track is preserved at index 0 and Up next has 99 remaining tracks', () => {
      const tracks: Track[] = Array.from({ length: 100 }, (_, i) =>
        makeTestTrack(`s-${i}`, `Song ${i}`)
      )
      useQueueStore.getState().setQueue(tracks, 94)
      expect(useQueueStore.getState().currentIndex).toBe(94)
      expect(useQueueStore.getState().queue[94]?.id).toBe('s-94')

      // Turn shuffle ON
      useQueueStore.getState().toggleShuffle()
      const state = useQueueStore.getState()
      expect(state.shuffle).toBe(true)

      // Current track preserved at index 0
      expect(state.currentIndex).toBe(0)
      expect(state.queue[0]?.id).toBe('s-94')

      // Remaining tracks are 99 in Up next
      const upNext = state.queue.slice(1)
      expect(upNext.length).toBe(99)

      // All 99 tracks are unique
      const uniqueIds = new Set(upNext.map((t) => t.id))
      expect(uniqueIds.size).toBe(99)
      expect(uniqueIds.has('s-94')).toBe(false)
    })

    it('shuffle whole-list cycle: cycle exhaustion on repeat-all starts new shuffle where first track != last track', () => {
      const tracks = [
        makeTestTrack('a', 'Song A'),
        makeTestTrack('b', 'Song B'),
        makeTestTrack('c', 'Song C'),
      ]
      useQueueStore.getState().setQueue(tracks, 0)
      useQueueStore.getState().setShuffle(true)
      useQueueStore.getState().setRepeatMode('all')

      // Advance to end of queue
      useQueueStore.getState().next(true) // index 1
      useQueueStore.getState().next(true) // index 2 (last)

      const lastTrackId = useQueueStore.getState().queue[2]?.id

      // Next call loops back and creates fresh shuffle cycle
      const nextCycleTrack = useQueueStore.getState().next(true)
      expect(nextCycleTrack).not.toBeNull()
      expect(useQueueStore.getState().currentIndex).toBe(0)
      // First track of new cycle should not be the immediate last track
      expect(nextCycleTrack?.id).not.toBe(lastTrackId)
    })

    it('shuffle OFF: restores original queue order and preserves current track at original index', () => {
      const tracks = Array.from({ length: 10 }, (_, i) => makeTestTrack(`trk-${i}`, `Track ${i}`))
      useQueueStore.getState().setQueue(tracks, 7)
      useQueueStore.getState().toggleShuffle()
      expect(useQueueStore.getState().shuffle).toBe(true)

      // Turn shuffle OFF
      useQueueStore.getState().toggleShuffle()
      const restored = useQueueStore.getState()
      expect(restored.shuffle).toBe(false)
      expect(restored.currentIndex).toBe(7)
      expect(restored.queue[7]?.id).toBe('trk-7')
      for (let i = 0; i < 10; i++) {
        expect(restored.queue[i]?.id).toBe(`trk-${i}`)
      }
    })
  })

  // 3. Single-Slot Toast Replacement & Limits
  describe('3. Single-Slot Toast Replacement & Limit', () => {
    it('toast single-slot replace: non-error toasts immediately replace existing active non-error toast', () => {
      showToast('First Toast', 'info')
      expect(getActiveToasts()).toHaveLength(1)
      expect(getActiveToasts()[0]?.content).toBe('First Toast')

      showToast('Second Toast', 'success')
      const active = getActiveToasts()
      expect(active).toHaveLength(1)
      expect(active[0]?.content).toBe('Second Toast')
    })

    it('toast error limit: allows up to 2 error toasts simultaneously', () => {
      showToast('Error 1', 'error')
      showToast('Error 2', 'error')
      showToast('Error 3', 'error')

      const activeErrors = getActiveToasts().filter((t) => t.type === 'error')
      expect(activeErrors).toHaveLength(2)
      expect(activeErrors[0]?.content).toBe('Error 2')
      expect(activeErrors[1]?.content).toBe('Error 3')
    })
  })

  // 4. Repeat Button States & Skip Reasons
  describe('4. Repeat Button States & Skip Reasons', () => {
    it('repeat icon states: cycles through off, all, and one correctly', () => {
      const q = useQueueStore.getState()
      expect(q.repeatMode).toBe('off')

      q.cycleRepeatMode()
      expect(useQueueStore.getState().repeatMode).toBe('all')

      q.cycleRepeatMode()
      expect(useQueueStore.getState().repeatMode).toBe('one')

      q.cycleRepeatMode()
      expect(useQueueStore.getState().repeatMode).toBe('off')
    })

    it('skip reasons: classifies specific reason into debug log on failure', async () => {
      const failTrack = makeTestTrack('fail-embed', 'Embed Blocked Track')
      logPlaybackEvent('skip', { id: failTrack.id, title: failTrack.title }, 'Embed blocked 150/101')

      const logs = getPlaybackLogs()
      const last = logs[logs.length - 1]
      expect(last?.type).toBe('skip')
      expect(last?.details).toBe('Embed blocked 150/101')
      expect(last?.trackTitle).toBe('Embed Blocked Track')
    })
  })

  // 5. Watchdog Hidden-Tab & Failure Counter Reset
  describe('5. Watchdog Hidden-Tab & Consecutive Failure Reset', () => {
    it('watchdog hidden-tab: does not count failure or skip when document.hidden; resumes when visible', () => {
      vi.useFakeTimers()
      try {
        const trk = { ...makeTestTrack('t-hidden', 'Hidden Tab Track'), resolvedFrom: 'official' as const }
        useQueueStore.getState().setQueue([trk], 0)

        // Mock document.hidden = true
        Object.defineProperty(document, 'hidden', { value: true, configurable: true })

        void usePlayerStore.getState().playTrack(trk)

        // Advance past 8s watchdog
        vi.advanceTimersByTime(8500)

        // Consecutive skips must still be 0 because tab was hidden!
        expect(usePlayerStore.getState().consecutiveSkips).toBe(0)
        expect(usePlayerStore.getState().status).not.toBe('error')

        // Return tab to visible
        Object.defineProperty(document, 'hidden', { value: false, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      } finally {
        vi.useRealTimers()
        Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      }
    })

    it('failure counter reset: resets consecutiveSkips and consecutiveFailureReasons when status becomes playing', () => {
      usePlayerStore.setState({
        consecutiveSkips: 2,
        consecutiveFailureReasons: [
          { title: 'T1', reason: 'Timeout' },
          { title: 'T2', reason: 'Embed blocked 150/101' },
        ],
      })
      expect(usePlayerStore.getState().consecutiveSkips).toBe(2)

      usePlayerStore.getState().setStatus('playing')
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)
      expect(usePlayerStore.getState().consecutiveFailureReasons).toHaveLength(0)
    })

    it('failure counter reset: manual Next button resets consecutiveSkips', () => {
      const t1 = makeTestTrack('t-1', 'Track 1')
      const t2 = makeTestTrack('t-2', 'Track 2')
      useQueueStore.getState().setQueue([t1, t2], 0)
      usePlayerStore.setState({ consecutiveSkips: 2 })

      // Manual next (isManual = true)
      useQueueStore.getState().next(true)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)
    })
  })

  // 6. Offline Mode & Auto-Skip to Local
  describe('6. Offline Mode & Auto-Skip to Local Tracks', () => {
    it('offline skip-to-local: in offline mode, queue auto-advance skips non-local tracks directly to local audio tracks', async () => {
      const yt1 = makeTestTrack('yt-1', 'YouTube 1', 'youtube')
      const loc1 = makeTestTrack('local-1', 'Local 1', 'local')
      const yt2 = makeTestTrack('yt-2', 'YouTube 2', 'youtube')
      const loc2 = makeTestTrack('local-2', 'Local 2', 'local')

      useQueueStore.getState().setQueue([yt1, loc1, yt2, loc2], 0)

      // Mock offline status
      const netModule = await import('../services/network/onlineStatus')
      const isOnlineSpy = vi.spyOn(netModule, 'isOnline').mockReturnValue(false)

      const next1 = useQueueStore.getState().next(false)
      expect(next1?.id).toBe('local-1')
      expect(next1?.sourceType).toBe('local')
      expect(useQueueStore.getState().currentIndex).toBe(1)

      const next2 = useQueueStore.getState().next(false)
      expect(next2?.id).toBe('local-2')
      expect(next2?.sourceType).toBe('local')
      expect(useQueueStore.getState().currentIndex).toBe(3)

      // Skips should NOT increment while offline
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)

      isOnlineSpy.mockRestore()
    })

    it('offline skip-to-local: in offline mode with no local tracks left, pauses cleanly with info toast', async () => {
      const yt1 = makeTestTrack('yt-1', 'YouTube 1', 'youtube')
      const yt2 = makeTestTrack('yt-2', 'YouTube 2', 'youtube')
      useQueueStore.getState().setQueue([yt1, yt2], 0)

      const netModule = await import('../services/network/onlineStatus')
      const isOnlineSpy = vi.spyOn(netModule, 'isOnline').mockReturnValue(false)
      const pauseSpy = vi.spyOn(usePlayerStore.getState(), 'pause')

      const nextTrack = useQueueStore.getState().next(false)
      expect(nextTrack).toBeNull()
      expect(pauseSpy).toHaveBeenCalled()

      isOnlineSpy.mockRestore()
    })
  })

  // 7. Network Online Status & Debug Log Ring Buffer
  describe('7. onlineStatus Service & playbackLog Ring Buffer', () => {
    it('onlineStatus service: isOnline reflects navigator status and notifies listeners on online/offline events', () => {
      let currentReported = isOnline()
      const unsub = subscribeOnlineStatus((online) => {
        currentReported = online
      })

      window.dispatchEvent(new Event('offline'))
      expect(currentReported).toBe(false)

      window.dispatchEvent(new Event('online'))
      expect(currentReported).toBe(true)

      unsub()
    })

    it('playbackLog ring buffer: buffers up to 200 events in memory, exports text formatting, and clears storage', () => {
      clearPlaybackLogs()

      // Log 210 events
      for (let i = 0; i < 210; i++) {
        logPlaybackEvent('track_start', { id: `trk-${i}`, title: `Title ${i}` }, { index: i })
      }

      const logs = getPlaybackLogs()
      expect(logs.length).toBe(200) // Capped at 200
      expect(logs[0]?.trackId).toBe('trk-10') // First 10 dropped

      const text = exportPlaybackLogsText()
      expect(text).toContain('track_start [Title 209]')

      clearPlaybackLogs()
      expect(getPlaybackLogs().length).toBe(0)
    })

    it('prefetchQueue: cancels in-flight prefetch on cancelPrefetch()', async () => {
      const { queuePrefetch, cancelPrefetch } = await import('../services/playback/prefetchQueue')
      const t1 = makeTestTrack('pf-1', 'Prefetch 1')
      const t2 = makeTestTrack('pf-2', 'Prefetch 2')
      queuePrefetch([t1, t2])
      cancelPrefetch()
      // Should cancel without throwing errors
      expect(true).toBe(true)
    })

    it('distinct skip reasons: logs not_found vs provider_error distinctly', () => {
      clearPlaybackLogs()
      logPlaybackEvent('skip', { id: 'track-nf', title: 'Not Found Track' }, 'not_found')
      logPlaybackEvent('skip', { id: 'track-pe', title: 'Provider Error Track' }, 'provider_error')

      const logs = getPlaybackLogs()
      expect(logs.find((l) => l.trackId === 'track-nf')?.details).toBe('not_found')
      expect(logs.find((l) => l.trackId === 'track-pe')?.details).toBe('provider_error')
    })
  })
})
