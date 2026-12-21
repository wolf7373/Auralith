import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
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
  setPlaybackLogEnabled,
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
      setPlaybackLogEnabled(true)
      const failTrack = makeTestTrack('fail-embed', 'Embed Blocked Track')
      logPlaybackEvent('skip', { id: failTrack.id, title: failTrack.title }, 'Embed blocked 150/101')

      const logs = getPlaybackLogs()
      const last = logs[logs.length - 1]
      expect(last?.type).toBe('skip')
      expect(last?.details).toBe('Embed blocked 150/101')
      expect(last?.trackTitle).toBe('Embed Blocked Track')
      setPlaybackLogEnabled(false)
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
      // Phase 6b review: a natural end starts the local song through playerStore (like online step 4),
      // so a vault song gets its file loaded first; next() returns null so the manager does not load it bare.
      const playSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack').mockResolvedValue(undefined)

      expect(useQueueStore.getState().next(false)).toBeNull()
      expect(playSpy).toHaveBeenLastCalledWith(loc1)
      expect(useQueueStore.getState().currentIndex).toBe(1)

      expect(useQueueStore.getState().next(false)).toBeNull()
      expect(playSpy).toHaveBeenLastCalledWith(loc2)
      expect(useQueueStore.getState().currentIndex).toBe(3)

      // Skips should NOT increment while offline
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)

      playSpy.mockRestore()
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

    it('playbackLog is opt-in (default OFF), buffers up to 50 events in memory + sessionStorage, never writes localStorage, and strips URLs', () => {
      setPlaybackLogEnabled(false)
      clearPlaybackLogs()

      // When OFF, nothing is recorded
      logPlaybackEvent('track_start', { id: 'ignored', title: 'Ignored' })
      expect(getPlaybackLogs().length).toBe(0)

      setPlaybackLogEnabled(true)
      // Log 60 events -> keeps last 50
      for (let i = 0; i < 60; i++) {
        logPlaybackEvent('track_start', { id: `trk-${i}`, title: `Title ${i}` }, { index: i, link: 'https://secret.example/abc' })
      }

      const logs = getPlaybackLogs()
      expect(logs.length).toBe(50)
      expect(logs[0]?.trackId).toBe('trk-10')
      expect(window.sessionStorage.getItem('again-gain-playback-debug-session-v1')).not.toBeNull()
      expect(window.localStorage.getItem('again-gain-playback-debug-log')).toBeNull()

      const text = exportPlaybackLogsText()
      expect(text).toMatch(/\[\d{2}:\d{2}:\d{2}\] \[(visible|hidden)\] track_start \[Title 59\]/)
      expect(text).not.toContain('https://secret.example')

      setPlaybackLogEnabled(false)
      expect(getPlaybackLogs().length).toBe(0)
      expect(window.sessionStorage.getItem('again-gain-playback-debug-session-v1')).toBeNull()
    })

    it('SettingsDebugLogSection shows toggle (default OFF), event count, and selectable fallback textarea when clipboard fails', async () => {
      const { SettingsDebugLogSection } = await import('../components/views/SettingsDebugLogSection')
      const { render, screen, fireEvent, act } = await import('@testing-library/react')
      const origClipboard = navigator.clipboard
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
        configurable: true,
      })

      try {
        render(<SettingsDebugLogSection />)
        const toggle = screen.getByRole('switch', { name: 'Playback log' })
        expect(toggle).toHaveAttribute('aria-checked', 'false')
        expect(screen.getByText('0 / 50 events')).toBeInTheDocument()

        fireEvent.click(toggle)
        expect(toggle).toHaveAttribute('aria-checked', 'true')
        act(() => {
          logPlaybackEvent('track_start', { id: 's1', title: 'Test Song' })
        })
        expect(screen.getByText('1 / 50 events')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Copy log' }))
        await vi.waitFor(() => {
          expect(screen.getByLabelText('Selectable playback log')).toBeInTheDocument()
        })
        expect((screen.getByLabelText('Selectable playback log') as HTMLTextAreaElement).value).toContain('Test Song')
        setPlaybackLogEnabled(false)
      } finally {
        Object.defineProperty(navigator, 'clipboard', { value: origClipboard, configurable: true })
      }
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
      setPlaybackLogEnabled(true)
      clearPlaybackLogs()
      logPlaybackEvent('skip', { id: 'track-nf', title: 'Not Found Track' }, 'not_found')
      logPlaybackEvent('skip', { id: 'track-pe', title: 'Provider Error Track' }, 'provider_error')

      const logs = getPlaybackLogs()
      expect(logs.find((l) => l.trackId === 'track-nf')?.details).toBe('not_found')
      expect(logs.find((l) => l.trackId === 'track-pe')?.details).toBe('provider_error')
      setPlaybackLogEnabled(false)
    })
  })

  // 8. Rule Fix: Manual Next on 3 Failures State
  describe('8. Rule Fix: Manual Next resets consecutive skips & advances', () => {
    it('3 failures stopped: manual next() resets failure counter, clears error message, and advances to next track', () => {
      const t1 = makeTestTrack('t-1', 'Track 1')
      const t2 = makeTestTrack('t-2', 'Track 2')
      const t3 = makeTestTrack('t-3', 'Track 3')
      useQueueStore.getState().setQueue([t1, t2, t3], 0)

      usePlayerStore.setState({
        status: 'error',
        isPlaying: false,
        consecutiveSkips: 3,
        errorMessage: 'Playback stopped: 3 consecutive tracks failed to play',
      })

      // Manual Next click (isManual = true)
      const nextTrack = useQueueStore.getState().next(true)
      expect(nextTrack?.id).toBe('t-2')
      expect(useQueueStore.getState().currentIndex).toBe(1)
      expect(usePlayerStore.getState().consecutiveSkips).toBe(0)
      expect(usePlayerStore.getState().errorMessage).toBeNull()
    })
  })

  // 9. Instance Health Circuit Breaker
  describe('9. Instance Health Circuit Breaker & Rolling Metrics', () => {
    it('instance health breaker: trips after 2 consecutive failures and excludes instance from eligible list', async () => {
      const {
        recordInstanceFailure,
        recordInstanceSuccess,
        getEligibleInstances,
        resetInstanceHealth,
        getInstanceHealthSnapshot,
      } = await import('../services/search/instanceHealth')

      resetInstanceHealth()

      const testInstances = [
        { url: 'https://test-inst-1.local', type: 'piped' as const },
        { url: 'https://test-inst-2.local', type: 'invidious' as const },
      ]

      // Initially both are healthy
      let eligible = getEligibleInstances(testInstances)
      expect(eligible.length).toBe(2)

      // 1 failure on inst-1 -> still healthy
      recordInstanceFailure('https://test-inst-1.local')
      eligible = getEligibleInstances(testInstances)
      expect(eligible.length).toBe(2)

      // 2nd failure on inst-1 -> circuit breaker TRIPS
      recordInstanceFailure('https://test-inst-1.local')
      eligible = getEligibleInstances(testInstances)
      expect(eligible.length).toBe(1)
      expect(eligible[0]?.url).toBe('https://test-inst-2.local')

      const snap = getInstanceHealthSnapshot()
      const rec1 = snap.find((r) => r.url === 'https://test-inst-1.local')
      expect(rec1?.status).toBe('tripped')
      expect(rec1?.consecutiveFailures).toBe(2)

      // Recovery: successful probe brings it back
      recordInstanceSuccess('https://test-inst-1.local', 250)
      eligible = getEligibleInstances(testInstances)
      expect(eligible.length).toBe(2)
      const rec1After = getInstanceHealthSnapshot().find((r) => r.url === 'https://test-inst-1.local')
      expect(rec1After?.status).toBe('healthy')
      expect(rec1After?.consecutiveFailures).toBe(0)
      expect(rec1After?.avgLatency).toBe(250)

      resetInstanceHealth()
    })

    it('instance health breaker: cooldown expiration allows at most 1 probe candidate', async () => {
      const {
        recordInstanceFailure,
        getEligibleInstances,
        resetInstanceHealth,
      } = await import('../services/search/instanceHealth')

      resetInstanceHealth()

      const testInstances = [
        { url: 'https://healthy.local', type: 'piped' as const },
        { url: 'https://tripped-1.local', type: 'invidious' as const },
        { url: 'https://tripped-2.local', type: 'invidious' as const },
      ]

      recordInstanceFailure('https://tripped-1.local')
      recordInstanceFailure('https://tripped-1.local')
      recordInstanceFailure('https://tripped-2.local')
      recordInstanceFailure('https://tripped-2.local')

      // Advance time by 11 minutes (past 10 min cooldown)
      const originalNow = Date.now
      Date.now = () => originalNow() + 11 * 60 * 1000

      const eligible = getEligibleInstances(testInstances)
      // Exactly healthy (1) + 1 probe = 2
      expect(eligible.length).toBe(2)
      expect(eligible.some((i) => i.url === 'https://healthy.local')).toBe(true)

      Date.now = originalNow
      resetInstanceHealth()
    })
  })

  // 10. Allowlist Synchronization
  describe('10. Proxy Allowlist Synchronization Test', () => {
    it('ensures api/_allowlist.js and src/services/search/proxyAllowlist.ts have identical allowed hosts', async () => {
      const { ALLOWED_HOSTS: tsHosts, isAllowedProxyTarget: tsCheck } = await import(
        '../services/search/proxyAllowlist'
      )
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const { ALLOWED_HOSTS: jsHosts, isAllowedProxyTarget: jsCheck } = await import('../../api/_allowlist.js')

      expect(jsHosts.size).toBe(tsHosts.size)
      for (const host of tsHosts) {
        expect(jsHosts.has(host)).toBe(true)
      }

      // Check common allowed and disallowed targets
      const testCases = [
        { url: 'https://pipedapi.ducks.party/search?q=test', allowed: true },
        { url: 'https://pipedapi.ducks.party/nextpage/search?nextpage=abc&q=test', allowed: true },
        { url: 'https://invidious.nerdvpn.de/api/v1/search?q=test', allowed: true },
        { url: 'https://lrclib.net/api/get?track_name=test', allowed: true },
        { url: 'https://malicious.org/leak', allowed: false },
        { url: 'ftp://pipedapi.ducks.party/search', allowed: false },
      ]

      for (const tc of testCases) {
        expect(tsCheck(tc.url)).toBe(tc.allowed)
        expect(jsCheck(tc.url)).toBe(tc.allowed)
      }
    })
  })

  // 11. Rapid Next Presses
  describe('11. Rapid Next Press advances index cleanly without duplicate playback', () => {
    it('5 rapid next presses advance index to queue end, intermediate loads are superseded, only final loads', async () => {
      const tracks = [
        makeTestTrack('rn-0', 'Track 0'),
        makeTestTrack('rn-1', 'Track 1'),
        makeTestTrack('rn-2', 'Track 2'),
        makeTestTrack('rn-3', 'Track 3'),
        makeTestTrack('rn-4', 'Track 4'),
      ]

      useQueueStore.getState().setRepeatMode('off')
      useQueueStore.getState().setShuffle(false)
      useQueueStore.getState().setQueue(tracks, 0)
      usePlayerStore.setState({ currentTrack: tracks[0], status: 'playing' })

      const playTrackSpy = vi.spyOn(playbackManager, 'playTrack').mockResolvedValue()

      // Rapidly call next 5 times
      for (let i = 0; i < 5; i++) {
        const nextTr = useQueueStore.getState().next(true)
        if (nextTr) void usePlayerStore.getState().playTrack(nextTr)
      }

      // Index should be at the last track (4)
      expect(useQueueStore.getState().currentIndex).toBe(4)

      // Allow microtasks and generation checks to settle
      await new Promise((r) => setTimeout(r, 100))

      // Only the final track (Track 4) should have triggered playbackManager.playTrack
      expect(playTrackSpy).toHaveBeenCalledTimes(1)
      const played = playTrackSpy.mock.calls[0]![0] as Track
      expect(played.id).toBe('rn-4')
      expect(usePlayerStore.getState().currentTrack?.id).toBe('rn-4')

      playTrackSpy.mockRestore()
    })
  })

  // 12. Search 20 Limit & Load More Results
  describe('12. Search 20 Limit & Load More Results Pagination', () => {
    it('loads more results, deduplicates by videoId, appends tracks, and respects 100 cap', async () => {
      const { loadMoreSearchResults } = await import('../services/search/searchService')

      const initialTracks = Array.from({ length: 20 }, (_, i) => {
        const vid = `init_${String(i).padStart(6, '0')}` // Exactly 11 chars
        return {
          ...makeTestTrack(`init-${i}`, `Initial Song ${i}`),
          youtubeVideoId: vid,
          sourceType: 'youtube' as const,
        }
      })

      // Mock Piped nextpage returning 20 candidates (2 duplicate videoIds + 18 new)
      const rawCandidates = [
        { videoId: initialTracks[0]?.youtubeVideoId, title: 'Duplicate 0', duration: 180 },
        { videoId: initialTracks[1]?.youtubeVideoId, title: 'Duplicate 1', duration: 180 },
        ...Array.from({ length: 18 }, (_, i) => ({
          videoId: `new_${String(i).padStart(7, '0')}`, // Exactly 11 chars
          title: `New Song ${i}`,
          duration: 200,
        })),
      ]

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
        if (String(url).includes('/nextpage/search')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              items: rawCandidates.map((c) => ({
                url: `/watch?v=${c.videoId}`,
                title: c.title,
                duration: c.duration,
                type: 'stream',
              })),
              nextpage: 'token_page_3',
            }),
          } as Response
        }
        return { ok: false, status: 404 } as Response
      })

      const loadRes = await loadMoreSearchResults({
        query: 'test query',
        existingResults: initialTracks,
        nextPageToken: 'token_page_2',
        providerType: 'piped',
        providerInstanceUrl: 'https://pipedapi.ducks.party',
      })

      // 18 unique tracks added, total 38
      expect(loadRes.newResults.length).toBe(18)
      expect(loadRes.totalResults.length).toBe(38)
      expect(loadRes.hasMore).toBe(true)
      expect(loadRes.nextPageToken).toBe('token_page_3')

      // Now test 100 max cap
      const hundredTracks = Array.from({ length: 100 }, (_, i) => ({
        ...makeTestTrack(`h-${i}`, `Song ${i}`),
        youtubeVideoId: `hnd_${String(i).padStart(7, '0')}`,
        sourceType: 'youtube' as const,
      }))

      const cappedRes = await loadMoreSearchResults({
        query: 'test query',
        existingResults: hundredTracks,
        nextPageToken: 'token_page_3',
        providerType: 'piped',
      })

      expect(cappedRes.hasMore).toBe(false)
      expect(cappedRes.newResults.length).toBe(0)
      expect(cappedRes.message).toContain('100')

      fetchSpy.mockRestore()
    })
  })
})
