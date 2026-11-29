import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { AppLifecycle } from '../components/layout/AppLifecycle'
import { BackgroundPlaybackNote } from '../components/player/BackgroundPlaybackNote'
import { useRepositionVideo } from '../hooks/useRepositionVideo'
import { usePlayerStore } from '../stores/playerStore'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../adapters/types'
import { BACKGROUND_NOTE_KEY, BACKGROUND_NOTE_TEXT, youTubeMayPauseOnLock } from '../utils/backgroundPlayback'
import { applyUpdate, isUpdateReady, registerServiceWorker, watchRegistration } from '../pwa/serviceWorkerUpdate'
import type { Track } from '../types'

const UA = {
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  desktopChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}
const ytTrack: Track = { id: 'yt-pZNYseeuV3g', title: 'Ruaan', artist: 'Arijit Singh', duration: 258, sourceType: 'youtube', youtubeVideoId: 'pZNYseeuV3g', createdAt: 0 }
const setUserAgent = (ua: string) => Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => ua })
const setHidden = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  usePlayerStore.setState({ currentTrack: null, status: 'idle', isPlaying: false })
})

describe('Phase 9 honest note: YouTube may stop on screen lock', () => {
  it('mobile Chrome / Safari only; not Brave, Firefox or desktop', () => {
    expect(youTubeMayPauseOnLock({ userAgent: UA.androidChrome })).toBe(true)
    expect(youTubeMayPauseOnLock({ userAgent: UA.iphoneSafari })).toBe(true)
    expect(youTubeMayPauseOnLock({ userAgent: UA.iphoneChrome })).toBe(true)
    expect(youTubeMayPauseOnLock({ userAgent: UA.androidChrome, brave: {} })).toBe(false) // Brave keeps Chrome's UA
    expect(youTubeMayPauseOnLock({ userAgent: UA.androidFirefox })).toBe(false)
    expect(youTubeMayPauseOnLock({ userAgent: UA.desktopChrome })).toBe(false)
    expect(youTubeMayPauseOnLock({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.5 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true) // iPadOS
  })

  it('shown once while a YouTube track plays on mobile Chrome; dismiss hides it for good; never for local audio', () => {
    window.localStorage.removeItem(BACKGROUND_NOTE_KEY)
    setUserAgent(UA.androidChrome)
    usePlayerStore.setState({ currentTrack: { ...ytTrack, sourceType: 'local', youtubeVideoId: undefined } })
    const { unmount } = render(<BackgroundPlaybackNote />)
    expect(screen.queryByTestId('background-playback-note')).toBeNull()
    act(() => usePlayerStore.setState({ currentTrack: ytTrack }))
    expect(screen.getByTestId('background-playback-note')).toHaveTextContent(BACKGROUND_NOTE_TEXT)
    fireEvent.click(screen.getByRole('button', { name: 'Note band karo' }))
    expect(screen.queryByTestId('background-playback-note')).toBeNull()
    expect(window.localStorage.getItem(BACKGROUND_NOTE_KEY)).toBe('1')
    unmount()
    render(<BackgroundPlaybackNote />)
    expect(screen.queryByTestId('background-playback-note')).toBeNull()
    window.localStorage.removeItem(BACKGROUND_NOTE_KEY)
  })

  it('dismissing one note hides every mounted copy (Settings under the Now Playing drawer)', () => {
    window.localStorage.removeItem(BACKGROUND_NOTE_KEY)
    setUserAgent(UA.androidChrome)
    usePlayerStore.setState({ currentTrack: ytTrack })
    render(<><BackgroundPlaybackNote /><BackgroundPlaybackNote /></>)
    expect(screen.getAllByTestId('background-playback-note')).toHaveLength(2)
    fireEvent.click(screen.getAllByRole('button', { name: 'Note band karo' })[0]!)
    expect(screen.queryAllByTestId('background-playback-note')).toHaveLength(0)
    window.localStorage.removeItem(BACKGROUND_NOTE_KEY)
  })

  it('desktop: no note even with a YouTube track', () => {
    setUserAgent(UA.desktopChrome)
    usePlayerStore.setState({ currentTrack: ytTrack })
    render(<BackgroundPlaybackNote />)
    expect(screen.queryByTestId('background-playback-note')).toBeNull()
  })
})

describe('Phase 9 lifecycle: load watchdog vs hidden tab and lock-screen pause', () => {
  class LoadingForever implements PlaybackAdapter {
    readonly sourceType = 'local' as const
    events: PlaybackAdapterEvents | null = null
    setEventListeners(events: PlaybackAdapterEvents | null) {
      this.events = events
    }
    async load() {
      this.events?.onStateChange('loading')
    }
    async play() {}
    pause() {}
    seek() {}
    setVolume() {}
    destroy() {}
  }
  const song = (id: string): Track => ({ id, title: id, artist: 'Main', duration: 200, sourceType: 'local', localFile: new Blob(['x']), createdAt: 0 })
  let playSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    playbackManager.resetForTesting()
    adapterRegistry.register('local', () => new LoadingForever())
    playSpy = vi.spyOn(usePlayerStore.getState(), 'play')
    usePlayerStore.setState({ play: playSpy as unknown as () => Promise<void> })
  })

  const load = async (track: Track) => {
    await act(async () => {
      void usePlayerStore.getState().playTrack(track)
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  it('unchanged: hidden while still loading at 8s, it tries play() once the tab is visible again', async () => {
    setHidden(true)
    await load(song('a'))
    await act(() => vi.advanceTimersByTimeAsync(8000))
    expect(playSpy).not.toHaveBeenCalled()
    act(() => setHidden(false))
    expect(playSpy).toHaveBeenCalledTimes(1)
  })

  it('new: paused from the lock screen while loading: no resume on unlock, and not counted as a failure', async () => {
    setHidden(true)
    await load(song('a'))
    act(() => usePlayerStore.getState().pause()) // MediaSession "pause" calls the same store action
    await act(() => vi.advanceTimersByTimeAsync(8000))
    act(() => setHidden(false))
    expect(playSpy).not.toHaveBeenCalled()
    expect(usePlayerStore.getState()).toMatchObject({ status: 'paused', consecutiveSkips: 0, currentTrack: { id: 'a' } })
  })

  it('new: a watchdog left over from an earlier track does not act on the next one', async () => {
    setHidden(true)
    await load(song('a'))
    await act(() => vi.advanceTimersByTimeAsync(8000)) // track a: waits for visible
    await load(song('b')) // next from the lock screen
    act(() => setHidden(false))
    expect(playSpy).not.toHaveBeenCalled() // b's own watchdog has not fired yet
  })
})

describe('Phase 9 lifecycle: video back on its anchor when the tab is visible again', () => {
  it('layout changed while hidden (no resize ran): visible re-measures and moves the video container', async () => {
    const container = document.createElement('div')
    container.id = 'yt-player-container'
    const anchor = document.createElement('div')
    anchor.id = 'video-nowplaying-anchor'
    document.body.append(container, anchor)
    let rect = { top: 100, left: 20, width: 320, height: 180 }
    anchor.getBoundingClientRect = () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON: () => ({}) })
    function Probe() {
      useRepositionVideo(undefined, true)
      return null
    }
    render(<><Probe /><AppLifecycle /></>)
    expect(container.style.top).toBe('100px')

    act(() => setHidden(true))
    rect = { top: 40, left: 0, width: 390, height: 219 } // e.g. rotated / browser bar gone while locked
    act(() => setHidden(false))
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))))
    expect(container.style).toMatchObject({ top: '40px', left: '0px', width: '390px', height: '219px' })
    container.remove()
    anchor.remove()
  })
})

describe('Phase 9 service worker updates (page side)', () => {
  const fakeWorker = () => Object.assign(new EventTarget(), { state: 'installing' as ServiceWorkerState, postMessage: vi.fn() })

  it('dev build: never registers a service worker', () => {
    const register = vi.fn()
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register } })
    registerServiceWorker(false)
    expect(register).not.toHaveBeenCalled()
    delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker
  })

  it('a new worker waiting behind the active one shows the toast; Reload sends SKIP_WAITING and reloads on takeover', () => {
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload } as Location)
    const reg = Object.assign(new EventTarget(), { waiting: null, installing: null as ReturnType<typeof fakeWorker> | null })
    const sw = Object.assign(new EventTarget(), { controller: {} })
    watchRegistration(reg as unknown as ServiceWorkerRegistration, sw as unknown as ServiceWorkerContainer)
    render(<AppLifecycle />)
    expect(screen.queryByTestId('update-available-toast')).toBeNull()

    const worker = fakeWorker()
    reg.installing = worker
    act(() => {
      reg.dispatchEvent(new Event('updatefound'))
      worker.state = 'installed'
      worker.dispatchEvent(new Event('statechange'))
    })
    expect(screen.getByTestId('update-available-toast')).toHaveTextContent('Naya version aaya·Reload')
    sw.dispatchEvent(new Event('controllerchange')) // another tab updated: this one is not reloaded by surprise
    expect(reload).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(isUpdateReady()).toBe(false)
    sw.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('a worker already installing when register() resolves still shows the toast once installed', () => {
    const worker = fakeWorker()
    const reg = Object.assign(new EventTarget(), { waiting: null, installing: worker })
    const sw = Object.assign(new EventTarget(), { controller: {} })
    watchRegistration(reg as unknown as ServiceWorkerRegistration, sw as unknown as ServiceWorkerContainer)
    expect(isUpdateReady()).toBe(false)
    worker.state = 'installed'
    worker.dispatchEvent(new Event('statechange'))
    expect(isUpdateReady()).toBe(true)
    worker.state = 'redundant' // gone again: clears the shared waiting state for the next test
    worker.dispatchEvent(new Event('statechange'))
    expect(isUpdateReady()).toBe(false)
  })

  it('no lockup: the waiting worker gone, or never taking over, still reloads', () => {
    vi.useFakeTimers()
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload } as Location)
    applyUpdate() // nothing waiting any more
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
