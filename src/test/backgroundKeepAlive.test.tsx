import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { usePlayerStore } from '../stores/playerStore'
import type { Track } from '../types'

const keeper = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))
vi.mock('../services/background/backgroundKeeper', () => ({
  startKeepAlive: keeper.start,
  stopKeepAlive: keeper.stop,
  isKeepAliveRunning: () => false,
}))
import { useBackgroundKeepAlive } from '../hooks/useBackgroundKeepAlive'

const track: Track = { id: 'yt-x', title: 'X', artist: 'Y', duration: 200, sourceType: 'youtube', youtubeVideoId: 'x', createdAt: 0 }
function Host() {
  useBackgroundKeepAlive()
  return null
}
const setHidden = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
}

let play: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.useFakeTimers()
  keeper.start.mockClear()
  keeper.stop.mockClear()
  play = vi.fn(async () => {})
  usePlayerStore.setState({ currentTrack: track, status: 'idle', isPlaying: false, play: play as never })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  usePlayerStore.setState({ currentTrack: null, status: 'idle', isPlaying: false })
})

describe('background keep-alive (user decision 2026-11-29)', () => {
  it('starts the anchor while playing and stops it on a user pause; a user pause is never resumed', () => {
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    expect(keeper.start).toHaveBeenCalled()
    setHidden(true)
    act(() => {
      usePlayerStore.getState().pause() // real pause(): bumps the user-pause generation
    })
    expect(keeper.stop).toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(5000))
    expect(play).not.toHaveBeenCalled()
  })

  it('resumes (up to 3 tries) when the browser pauses the song while hidden', () => {
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    setHidden(true)
    act(() => usePlayerStore.setState({ status: 'paused', isPlaying: false })) // browser pause, not pause()
    expect(play).toHaveBeenCalledTimes(1)
    expect(keeper.stop).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(10000))
    expect(play).toHaveBeenCalledTimes(3)
  })

  it('end of queue (ended) stops the anchor and wake lock', () => {
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    act(() => usePlayerStore.setState({ status: 'ended', isPlaying: false }))
    expect(keeper.stop).toHaveBeenCalled()
  })

  it('local audio paused by the OS while hidden (headphones out, a call) is not resumed', () => {
    usePlayerStore.setState({ currentTrack: { ...track, id: 'local-1', sourceType: 'local', youtubeVideoId: undefined } })
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    setHidden(true)
    act(() => usePlayerStore.setState({ status: 'paused', isPlaying: false }))
    act(() => vi.advanceTimersByTime(5000))
    expect(play).not.toHaveBeenCalled()
    expect(keeper.stop).toHaveBeenCalled()
  })

  it('the 3-try cap holds across play/pause fights while hidden; gives up and stops the anchor; resets when visible', () => {
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    setHidden(true)
    for (let i = 0; i < 5; i++) {
      act(() => usePlayerStore.setState({ status: 'paused', isPlaying: false })) // browser pause
      act(() => usePlayerStore.setState({ status: 'playing', isPlaying: true })) // resume works briefly
    }
    act(() => usePlayerStore.setState({ status: 'paused', isPlaying: false }))
    act(() => vi.advanceTimersByTime(10000))
    expect(play).toHaveBeenCalledTimes(3)
    expect(keeper.stop).toHaveBeenCalled()

    setHidden(false) // back on screen: a later hidden spell gets 3 new tries
    act(() => usePlayerStore.setState({ status: 'playing' }))
    setHidden(true)
    act(() => usePlayerStore.setState({ status: 'paused', isPlaying: false }))
    expect(play).toHaveBeenCalledTimes(4)
  })

  it('does not resume a pause that happens while visible', () => {
    render(<Host />)
    act(() => usePlayerStore.setState({ status: 'playing' }))
    setHidden(false)
    act(() => usePlayerStore.setState({ status: 'paused' }))
    act(() => vi.advanceTimersByTime(5000))
    expect(play).not.toHaveBeenCalled()
    expect(keeper.stop).toHaveBeenCalled()
  })
})
