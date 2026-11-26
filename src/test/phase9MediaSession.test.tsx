import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import { AppLifecycle } from '../components/layout/AppLifecycle'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import type { Track } from '../types'

// Phase 9: lock screen / notification controls via navigator.mediaSession (mocked: jsdom has none).
class FakeMediaMetadata {
  title: string
  artist: string
  album: string
  artwork: MediaImage[]
  constructor(init: MediaMetadataInit) {
    this.title = init.title ?? ''
    this.artist = init.artist ?? ''
    this.album = init.album ?? ''
    this.artwork = [...(init.artwork ?? [])]
  }
}

const ruaan: Track = { id: 'yt-pZNYseeuV3g', title: 'Ruaan | Tiger 3 (feat. Arijit Singh)', artist: 'Arijit Singh - Topic', duration: 258, sourceType: 'youtube', youtubeVideoId: 'pZNYseeuV3g', createdAt: 0 }
// DARKHAAST while its official video plays: youtubeVideoId is the video, audioVideoId the song (audio upload).
const darkhaastVideo: Track = { id: 'yt--3vUz7QPljM', title: 'DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)', artist: 'Mithoon', duration: 432, audioDuration: 375, sourceType: 'youtube', youtubeVideoId: 'LMnJp_dSdnw', audioVideoId: '-3vUz7QPljM', resolvedFrom: 'official', createdAt: 0 }
const localSong: Track = { id: 'local:abc', title: 'Meri Recording', artist: 'Main', duration: 200, sourceType: 'local', localFileId: 'abc', createdAt: 0 }

let session: {
  metadata: FakeMediaMetadata | null
  playbackState: MediaSessionPlaybackState
  handlers: Map<string, MediaSessionActionHandler | null>
  setActionHandler: ReturnType<typeof vi.fn>
  setPositionState: ReturnType<typeof vi.fn>
}
const fire = (action: string, details: Record<string, unknown> = {}) => act(() => session.handlers.get(action)!({ action, ...details } as MediaSessionActionDetails))

describe('Phase 9 MediaSession', () => {
  const actions = { play: vi.fn(async () => {}), pause: vi.fn(), seek: vi.fn(), playTrack: vi.fn(async () => {}) }
  const queue = { next: vi.fn(() => darkhaastVideo as Track | null), smartPrevious: vi.fn(() => ({ action: 'play' as const, track: ruaan })) }
  const original = { player: { ...usePlayerStore.getState() }, queue: { ...useQueueStore.getState() } }

  beforeEach(() => {
    session = {
      metadata: null,
      playbackState: 'none',
      handlers: new Map(),
      setActionHandler: vi.fn((a: string, h: MediaSessionActionHandler | null) => void session.handlers.set(a, h)),
      setPositionState: vi.fn(),
    }
    Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
    vi.stubGlobal('MediaMetadata', FakeMediaMetadata)
    Object.values(actions).forEach((f) => f.mockClear())
    Object.values(queue).forEach((f) => f.mockClear())
    usePlayerStore.setState({ ...actions, currentTrack: ruaan, isPlaying: true, status: 'playing', currentTime: 30, duration: 258 })
    useQueueStore.setState(queue)
  })
  afterEach(() => {
    usePlayerStore.setState({ ...original.player, currentTrack: null, isPlaying: false, status: 'idle' })
    useQueueStore.setState(original.queue)
    delete (navigator as unknown as { mediaSession?: unknown }).mediaSession
    vi.unstubAllGlobals()
  })

  it('registers play, pause, previous, next, seekto and 10s seek back/forward; each calls the matching store action', () => {
    render(<AppLifecycle />)
    expect([...session.handlers.keys()].sort()).toEqual(['nexttrack', 'pause', 'play', 'previoustrack', 'seekbackward', 'seekforward', 'seekto'])

    fire('play')
    expect(actions.play).toHaveBeenCalledTimes(1)
    fire('pause')
    expect(actions.pause).toHaveBeenCalledTimes(1)

    fire('nexttrack')
    expect(queue.next).toHaveBeenCalledWith(true) // same as the Next button (manual)
    expect(actions.playTrack).toHaveBeenLastCalledWith(darkhaastVideo)

    fire('previoustrack')
    expect(queue.smartPrevious).toHaveBeenCalledWith(30) // same rule as the Previous button
    expect(actions.playTrack).toHaveBeenLastCalledWith(ruaan)

    fire('seekto', { seekTime: 120 })
    expect(actions.seek).toHaveBeenLastCalledWith(120)
    fire('seekbackward', {})
    expect(actions.seek).toHaveBeenLastCalledWith(20)
    fire('seekforward', {})
    expect(actions.seek).toHaveBeenLastCalledWith(40)
    act(() => usePlayerStore.setState({ currentTime: 255 }))
    fire('seekforward', {})
    expect(actions.seek).toHaveBeenLastCalledWith(258) // clamped to the duration
    act(() => usePlayerStore.setState({ currentTime: 4 }))
    fire('seekbackward', {})
    expect(actions.seek).toHaveBeenLastCalledWith(0)
  })

  it('metadata is the song (title, artist, art 96/192/512) and updates at once on a track change', () => {
    render(<AppLifecycle />)
    expect(session.metadata).toMatchObject({ title: 'Ruaan | Tiger 3 (feat. Arijit Singh)', artist: 'Arijit Singh', album: 'Auralith' })
    expect(session.metadata!.artwork.map((a) => a.sizes)).toEqual(['96x96', '192x192', '512x512'])
    expect(session.metadata!.artwork.every((a) => a.src.startsWith('https://i.ytimg.com/vi/pZNYseeuV3g/'))).toBe(true)
    expect(session.playbackState).toBe('playing')

    act(() => usePlayerStore.setState({ currentTrack: darkhaastVideo, currentTime: 0, duration: 432 }))
    expect(session.metadata).toMatchObject({ title: 'DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)', artist: 'Mithoon' })
    expect(session.setPositionState).toHaveBeenLastCalledWith({ duration: 432, position: 0, playbackRate: 1 })
  })

  it('while the official video plays, metadata stays the song: not the video title, channel or thumbnail', () => {
    usePlayerStore.setState({ currentTrack: darkhaastVideo, duration: 432 })
    render(<AppLifecycle />)
    // YouTube reports the video's own title and channel; the store keeps the song's for an official video
    act(() => usePlayerStore.getState().updateTrackMeta(darkhaastVideo.id, { title: 'DARKHAAST Full Video Song | SANAM RE', artist: 'T-Series' }))
    expect(session.metadata).toMatchObject({ title: 'DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)', artist: 'Mithoon' })
    expect(session.metadata!.artwork.every((a) => a.src.includes('/vi/-3vUz7QPljM/'))).toBe(true)
    expect(session.metadata!.artwork.some((a) => a.src.includes('LMnJp_dSdnw'))).toBe(false)
  })

  it('local audio: same controls, metadata from the file, app icon as artwork', () => {
    usePlayerStore.setState({ currentTrack: localSong, duration: 200, currentTime: 12 })
    render(<AppLifecycle />)
    expect(session.metadata).toMatchObject({ title: 'Meri Recording', artist: 'Main' })
    expect(session.metadata!.artwork.map((a) => a.src)).toEqual(['/icons/icon-192.png', '/icons/icon-512.png'])
    fire('pause')
    expect(actions.pause).toHaveBeenCalled()
  })

  it('playbackState and position follow the store: pause, a seek (jump), not every time tick; nothing playing clears it', () => {
    render(<AppLifecycle />)
    expect(session.setPositionState).toHaveBeenLastCalledWith({ duration: 258, position: 30, playbackRate: 1 })
    session.setPositionState.mockClear()

    act(() => usePlayerStore.setState({ currentTime: 30.5 })) // ordinary progress: the OS extrapolates it
    expect(session.setPositionState).not.toHaveBeenCalled()
    act(() => usePlayerStore.setState({ currentTime: 150 })) // a seek from the on-screen bar
    expect(session.setPositionState).toHaveBeenLastCalledWith({ duration: 258, position: 150, playbackRate: 1 })
    act(() => usePlayerStore.setState({ isPlaying: false, status: 'paused' }))
    expect(session.playbackState).toBe('paused')
    expect(session.setPositionState).toHaveBeenCalledTimes(2)

    act(() => usePlayerStore.setState({ currentTrack: null, isPlaying: false }))
    expect(session.metadata).toBeNull()
    expect(session.playbackState).toBe('none')
  })

  it('tab visible again: everything is re-sent (state changed while hidden is synced)', () => {
    render(<AppLifecycle />)
    session.setPositionState.mockClear()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(session.setPositionState).not.toHaveBeenCalled()
    session.metadata = null // e.g. the OS dropped it while locked
    hidden.mockReturnValue(false)
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(session.metadata).toMatchObject({ title: ruaan.title })
    expect(session.setPositionState).toHaveBeenCalledWith({ duration: 258, position: 30, playbackRate: 1 })
    hidden.mockRestore()
  })

  it('unmount removes every handler', () => {
    const { unmount } = render(<AppLifecycle />)
    unmount()
    expect([...session.handlers.values()].every((h) => h === null)).toBe(true)
  })
})
