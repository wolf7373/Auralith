import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, screen, fireEvent } from '@testing-library/react'
import type { Track } from '../types'
import { usePlayerStore, type PlayerState } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useLibraryStore } from '../stores/libraryStore'
import { toTrackSnapshot } from '../stores/libraryTypes'

const radio = vi.hoisted(() => ({ buildRadio: vi.fn() }))
vi.mock('../services/reco/radio', () => ({ buildRadio: radio.buildRadio }))
const mix = vi.hoisted(() => ({ build: vi.fn() }))
vi.mock('../services/reco/weeklyMix', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/reco/weeklyMix')>()),
  buildWeeklyMix: mix.build,
}))

import { useRadioAutoplay } from '../hooks/useRadioAutoplay'
import { useListenSignals } from '../hooks/useListenSignals'
import { resetWeeklyMixRetry } from '../hooks/useWeeklyMix'
import { loadListenEvents } from '../services/reco/listenSignals'
import { isoWeekKey, saveWeeklyMix } from '../services/reco/weeklyMix'
import { HomeForYou } from '../components/views/HomeForYou'

const t = (n: number, artist = `Artist ${n}`): Track => ({
  id: `yt-v${n}`, title: `Song ${n}`, artist, duration: 200, sourceType: 'youtube', youtubeVideoId: `v${n}`, createdAt: 0,
})
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
const ids = () => useQueueStore.getState().queue.map((x) => x.id)
const player = (s: Partial<PlayerState> | ((s: PlayerState) => Partial<PlayerState>)) =>
  act(() => usePlayerStore.setState(s))

function RadioHost() {
  useRadioAutoplay()
  return null
}
function SignalsHost() {
  useListenSignals()
  return null
}

let playTrack: ReturnType<typeof vi.fn>
beforeEach(() => {
  localStorage.clear()
  radio.buildRadio.mockReset()
  mix.build.mockReset()
  resetWeeklyMixRetry()
  playTrack = vi.fn(async () => {})
  useSettingsStore.setState({ radioEnabled: true })
  useQueueStore.setState({ queue: [], originalQueue: [], currentIndex: -1, repeatMode: 'off', shuffle: false })
  usePlayerStore.setState({ currentTrack: null, status: 'idle', currentTime: 0, duration: 0, playTrack: playTrack as never })
  useLibraryStore.setState({ history: [], likedTracks: [] })
})
afterEach(() => {
  usePlayerStore.setState({ currentTrack: null, status: 'idle' })
})

describe('Radio autoplay', () => {
  it('adds songs once when fewer than 3 are left after the current one, skipping ones already queued', async () => {
    radio.buildRadio.mockResolvedValue([t(2), t(10), t(11)])
    useQueueStore.setState({ queue: [t(1), t(2), t(3)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
    expect(radio.buildRadio.mock.calls[0]![1]).toEqual({ count: 5 })
    expect(ids()).toEqual(['yt-v1', 'yt-v2', 'yt-v3', 'yt-v10', 'yt-v11'])
    act(() => useQueueStore.setState({ currentIndex: 0 }))
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
  })

  it('stays out while 3+ songs are left, with repeat on, or when switched off; switching on starts it', async () => {
    radio.buildRadio.mockResolvedValue([t(10)])
    useQueueStore.setState({ queue: [t(1), t(2), t(3), t(4)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()

    act(() => useQueueStore.setState({ currentIndex: 1, repeatMode: 'all' }))
    player({ currentTrack: t(2) })
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()

    act(() => {
      useSettingsStore.setState({ radioEnabled: false })
      useQueueStore.setState({ repeatMode: 'off' })
    })
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()

    act(() => useSettingsStore.setState({ radioEnabled: true }))
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
  })

  it('nothing is fetched on app start while the restored song is paused; playing starts it', async () => {
    radio.buildRadio.mockResolvedValue([t(10)])
    useQueueStore.setState({ queue: [t(1), t(2)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'paused' })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()
    player({ status: 'playing' })
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
  })

  it('a song played on its own with an empty queue gets a queue: that song, then the Radio songs (shuffle kept)', async () => {
    radio.buildRadio.mockResolvedValue([t(10), t(11)])
    useQueueStore.setState({ shuffle: true })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    const q = useQueueStore.getState()
    expect(ids()).toEqual(['yt-v1', 'yt-v10', 'yt-v11'])
    expect(q.currentIndex).toBe(0)
    expect(q.shuffle).toBe(true)
    expect(playTrack).not.toHaveBeenCalled()
  })

  it('an answer asked for an empty queue goes into the queue set meanwhile (song first, queue second)', async () => {
    let resolve: (v: Track[]) => void = () => {}
    radio.buildRadio.mockImplementationOnce(() => new Promise<Track[]>((r) => { resolve = r }))
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    act(() => useQueueStore.getState().setQueue([t(1), t(2)], 0))
    await act(async () => resolve([t(10), t(11)]))
    await flush()
    expect(ids()).toEqual(['yt-v1', 'yt-v2', 'yt-v10', 'yt-v11'])
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
  })

  it('a late answer is dropped when repeat came on; asked again after; a queue the user cleared stays empty', async () => {
    let resolve: (v: Track[]) => void = () => {}
    radio.buildRadio
      .mockImplementationOnce(() => new Promise<Track[]>((r) => { resolve = r }))
      .mockResolvedValue([t(20)])
    useQueueStore.setState({ queue: [t(1), t(2)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    act(() => useQueueStore.setState({ repeatMode: 'all' }))
    await act(async () => resolve([t(10)]))
    await flush()
    expect(ids()).toEqual(['yt-v1', 'yt-v2'])

    act(() => useQueueStore.setState({ repeatMode: 'off' }))
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(2)
    expect(ids()).toEqual(['yt-v1', 'yt-v2', 'yt-v20'])

    act(() => useQueueStore.getState().clearQueue())
    await flush()
    expect(ids()).toEqual([])
    expect(radio.buildRadio).toHaveBeenCalledTimes(2)
  })

  it('does not add a song already queued under another id (quick play / other upload of the same video)', async () => {
    radio.buildRadio.mockResolvedValue([t(2), t(10)])
    useQueueStore.setState({ queue: [t(1), { ...t(2), id: 'yt-v2-1733000000000' }], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    expect(ids()).toEqual(['yt-v1', 'yt-v2-1733000000000', 'yt-v10'])
  })

  it('with shuffle on, Radio songs also join the unshuffled order', async () => {
    radio.buildRadio.mockResolvedValue([t(10)])
    useQueueStore.setState({ queue: [t(2), t(1)], originalQueue: [t(1), t(2)], currentIndex: 1, shuffle: true })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    expect(ids()).toEqual(['yt-v2', 'yt-v1', 'yt-v10'])
    expect(useQueueStore.getState().originalQueue.map((x) => x.id)).toEqual(['yt-v1', 'yt-v2', 'yt-v10'])
  })

  it('leaves the queue alone when the current song is not part of it', async () => {
    useQueueStore.setState({ queue: [t(5), t(6)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()
  })

  it('drops a late answer for a song the user already left, then seeds from the new song', async () => {
    let resolveFirst: (v: Track[]) => void = () => {}
    radio.buildRadio
      .mockImplementationOnce(() => new Promise<Track[]>((r) => { resolveFirst = r }))
      .mockResolvedValue([t(20)])
    useQueueStore.setState({ queue: [t(1), t(2)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1), status: 'playing' })
    render(<RadioHost />)
    await flush() // the first Radio request is now in flight
    act(() => {
      useQueueStore.setState({ currentIndex: 1 })
      usePlayerStore.setState({ currentTrack: t(2) })
    })
    await act(async () => resolveFirst([t(10)]))
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(2)
    expect(radio.buildRadio.mock.calls[1]![0].id).toBe('yt-v2')
    expect(ids()).toEqual(['yt-v1', 'yt-v2', 'yt-v20'])
  })
})

describe('listening signals hook', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 1, 10))
  })
  afterEach(() => vi.useRealTimers())

  /** Plays `sec` seconds: the clock and the position move together, one update per second like the player. */
  const play = (sec: number) => {
    for (let i = 0; i < sec; i++) {
      vi.setSystemTime(Date.now() + 1000)
      player((s) => ({ currentTime: s.currentTime + 1 }))
    }
  }
  const start = (n: number) => {
    player({ currentTrack: t(n), status: 'loading', currentTime: 0, duration: 200 })
    player({ status: 'playing' })
  }
  const outcomes = () => loadListenEvents().map((e) => [e.id, e.outcome])

  it('records streamed / skipped songs when the next one starts; a song that never played is not counted', () => {
    render(<SignalsHost />)
    start(1)
    play(40)
    start(2)
    play(4)
    player({ currentTrack: t(3), status: 'loading', currentTime: 0 })
    player({ currentTrack: t(4), status: 'loading' })
    expect(outcomes()).toEqual([['yt-v1', 'stream'], ['yt-v2', 'skip']])
  })

  it('player order (next song first, its status after): the next song is not marked ended, a quick skip is a skip', () => {
    render(<SignalsHost />)
    start(1)
    play(5)
    player({ status: 'ended' })
    player({ currentTrack: t(2) }) // status still says 'ended' (the old song's)
    player({ status: 'loading', currentTime: 0 })
    player({ status: 'playing' })
    play(3)
    player({ currentTrack: t(3) }) // the user skips: status still says 'playing'
    player({ status: 'loading', currentTime: 0 })
    expect(outcomes()).toEqual([['yt-v1', 'stream'], ['yt-v2', 'skip']])
  })

  it('a seek forward, or a jump while paused, is not listening', () => {
    render(<SignalsHost />)
    start(1)
    play(5)
    player({ currentTime: 120 })
    play(2)
    player({ status: 'paused' })
    vi.setSystemTime(Date.now() + 60_000)
    player({ currentTime: 180 })
    player({ status: 'playing' })
    play(2)
    player({ currentTrack: t(2), status: 'loading', currentTime: 0 })
    expect(outcomes()).toEqual([['yt-v1', 'skip']])
  })

  it('a song that failed is not counted; one that recovered after an error is', () => {
    render(<SignalsHost />)
    start(1)
    play(3)
    player({ status: 'error' })
    start(2) // the app moves on
    player({ status: 'error' })
    player({ status: 'playing' })
    play(40)
    start(3)
    expect(outcomes()).toEqual([['yt-v2', 'stream']])
  })

  it('repeat one: each play of the same song counts', () => {
    render(<SignalsHost />)
    start(1)
    play(40)
    player({ status: 'ended' })
    player({ status: 'loading', currentTime: 0 })
    player({ status: 'playing' })
    play(40)
    start(2)
    expect(outcomes()).toEqual([['yt-v1', 'stream'], ['yt-v1', 'stream']])
  })

  it('closing the app records a streamed song once, and never a short listen', () => {
    render(<SignalsHost />)
    start(1)
    play(40)
    act(() => { window.dispatchEvent(new Event('pagehide')) })
    start(2)
    play(3)
    act(() => { window.dispatchEvent(new Event('pagehide')) })
    expect(outcomes()).toEqual([['yt-v1', 'stream']])
  })
})

describe('Home "For you this week"', () => {
  const withHistory = (n: number) =>
    useLibraryStore.setState({
      history: Array.from({ length: n }, (_, i) => ({ track: toTrackSnapshot(t(100 + i)), playedAt: 0 })),
    })

  it('asks for a few songs first', () => {
    withHistory(2)
    render(<HomeForYou />)
    expect(screen.getByText('Play 3 songs to unlock your weekly mix')).toBeInTheDocument()
    expect(mix.build).not.toHaveBeenCalled()
  })

  it('builds once, shows the songs, and "Play mix" queues the whole mix', async () => {
    withHistory(3)
    mix.build.mockResolvedValue([t(10), t(11)])
    render(<HomeForYou />)
    expect(screen.getByText('Building your mix…')).toBeInTheDocument()
    await flush()
    expect(mix.build).toHaveBeenCalledTimes(1)
    expect(screen.getByText('2 new songs from artists you play, new every Monday')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Play mix' }))
    expect(ids()).toEqual(['yt-v10', 'yt-v11'])
    expect(playTrack).toHaveBeenCalledWith(expect.objectContaining({ id: 'yt-v10' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play Song 11' }))
    expect(useQueueStore.getState().currentIndex).toBe(1)
  })

  it('uses this week\'s cached mix without building', () => {
    withHistory(3)
    saveWeeklyMix(isoWeekKey(), [t(30)])
    render(<HomeForYou />)
    expect(screen.getByRole('button', { name: 'Play Song 30' })).toBeInTheDocument()
    expect(mix.build).not.toHaveBeenCalled()
  })

  it('shows a retry when nothing came back, and retry builds again', async () => {
    withHistory(3)
    mix.build.mockResolvedValueOnce([]).mockResolvedValueOnce([t(40)])
    render(<HomeForYou />)
    await flush()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    await flush()
    expect(mix.build).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: 'Play Song 40' })).toBeInTheDocument()
  })

  it('after a failed build, opening Home again does not rebuild right away', async () => {
    withHistory(3)
    mix.build.mockResolvedValue([])
    const first = render(<HomeForYou />)
    await flush()
    expect(screen.getByRole('status')).toHaveTextContent('could not be built')
    first.unmount()
    render(<HomeForYou />)
    await flush()
    expect(screen.getByRole('status')).toHaveTextContent('could not be built')
    expect(mix.build).toHaveBeenCalledTimes(1)
  })

  it('offline: says so, and builds once the connection is back', async () => {
    withHistory(3)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    mix.build.mockResolvedValue([t(50)])
    render(<HomeForYou />)
    expect(screen.getByRole('status')).toHaveTextContent('You are offline')
    expect(mix.build).not.toHaveBeenCalled()
    online.mockReturnValue(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    await flush()
    expect(mix.build).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Play Song 50' })).toBeInTheDocument()
    online.mockRestore()
  })
})
