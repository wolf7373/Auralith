import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act, screen, fireEvent } from '@testing-library/react'
import type { Track } from '../types'
import { usePlayerStore } from '../stores/playerStore'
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
import { loadListenEvents } from '../services/reco/listenSignals'
import { isoWeekKey, saveWeeklyMix } from '../services/reco/weeklyMix'
import { HomeForYou } from '../components/views/HomeForYou'

const t = (n: number, artist = `Artist ${n}`): Track => ({
  id: `yt-v${n}`, title: `Song ${n}`, artist, duration: 200, sourceType: 'youtube', youtubeVideoId: `v${n}`, createdAt: 0,
})
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })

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
    usePlayerStore.setState({ currentTrack: t(1) })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
    expect(radio.buildRadio.mock.calls[0]![1]).toEqual({ count: 5 })
    expect(useQueueStore.getState().queue.map((x) => x.id)).toEqual(['yt-v1', 'yt-v2', 'yt-v3', 'yt-v10', 'yt-v11'])
    act(() => useQueueStore.setState({ currentIndex: 0 }))
    await flush()
    expect(radio.buildRadio).toHaveBeenCalledTimes(1)
  })

  it('stays out while 3+ songs are left, with repeat on, or when switched off; switching on starts it', async () => {
    radio.buildRadio.mockResolvedValue([t(10)])
    useQueueStore.setState({ queue: [t(1), t(2), t(3), t(4)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1) })
    render(<RadioHost />)
    await flush()
    expect(radio.buildRadio).not.toHaveBeenCalled()

    act(() => useQueueStore.setState({ currentIndex: 1, repeatMode: 'all' }))
    act(() => usePlayerStore.setState({ currentTrack: t(2) }))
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

  it('a song played on its own with an empty queue gets a queue: that song, then the Radio songs', async () => {
    radio.buildRadio.mockResolvedValue([t(10), t(11)])
    usePlayerStore.setState({ currentTrack: t(1) })
    render(<RadioHost />)
    await flush()
    const q = useQueueStore.getState()
    expect(q.queue.map((x) => x.id)).toEqual(['yt-v1', 'yt-v10', 'yt-v11'])
    expect(q.currentIndex).toBe(0)
    expect(playTrack).not.toHaveBeenCalled()
  })

  it('leaves the queue alone when the current song is not part of it', async () => {
    useQueueStore.setState({ queue: [t(5), t(6)], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: t(1) })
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
    usePlayerStore.setState({ currentTrack: t(1) })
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
    expect(useQueueStore.getState().queue.map((x) => x.id)).toEqual(['yt-v1', 'yt-v2', 'yt-v20'])
  })
})

describe('listening signals hook', () => {
  it('records streamed / skipped songs when the next one starts; a song that never played is not counted', () => {
    render(<SignalsHost />)
    act(() => usePlayerStore.setState({ currentTrack: t(1), status: 'loading' }))
    act(() => usePlayerStore.setState({ status: 'playing', currentTime: 40, duration: 200 }))
    act(() => usePlayerStore.setState({ currentTrack: t(2), status: 'loading', currentTime: 0 }))
    act(() => usePlayerStore.setState({ status: 'playing', currentTime: 4 }))
    act(() => usePlayerStore.setState({ currentTrack: t(3), status: 'loading', currentTime: 0 }))
    act(() => usePlayerStore.setState({ currentTrack: t(4), status: 'loading' }))
    expect(loadListenEvents().map((e) => [e.id, e.outcome])).toEqual([
      ['yt-v1', 'stream'],
      ['yt-v2', 'skip'],
    ])
  })

  it('a song that ended on its own counts as streamed', () => {
    render(<SignalsHost />)
    act(() => usePlayerStore.setState({ currentTrack: t(1), status: 'playing', currentTime: 5, duration: 8 }))
    act(() => usePlayerStore.setState({ status: 'ended' }))
    act(() => usePlayerStore.setState({ currentTrack: t(2), status: 'loading' }))
    expect(loadListenEvents()[0]!.outcome).toBe('stream')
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
    expect(screen.getByText('Your weekly mix starts after 3 songs')).toBeInTheDocument()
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
    expect(useQueueStore.getState().queue.map((x) => x.id)).toEqual(['yt-v10', 'yt-v11'])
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
})
