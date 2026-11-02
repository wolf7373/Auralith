import { describe, it, expect, beforeEach, vi } from 'vitest'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../types'
import { playbackManager } from '../PlaybackAdapterManager'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import type { Track } from '../../types'

class MockAdapter implements PlaybackAdapter {
  readonly sourceType: 'youtube' | 'local'
  events: PlaybackAdapterEvents | null = null
  loadedTrack: Track | null = null
  isPlaying = false
  currentTime = 0
  volume = 1
  pauseCalls = 0
  playCalls = 0
  loadCalls = 0

  constructor(sourceType: 'youtube' | 'local') {
    this.sourceType = sourceType
  }

  setEventListeners(events: PlaybackAdapterEvents | null): void {
    this.events = events
  }

  async load(track: Track): Promise<void> {
    this.loadCalls += 1
    this.loadedTrack = track
    this.events?.onStateChange('loading')
  }

  async play(): Promise<void> {
    this.playCalls += 1
    this.isPlaying = true
    this.events?.onStateChange('playing')
  }

  pause(): void {
    this.pauseCalls += 1
    this.isPlaying = false
    this.events?.onStateChange('paused')
  }

  seek(seconds: number): void {
    this.currentTime = seconds
    this.events?.onTimeUpdate(seconds, this.loadedTrack?.duration || 100)
  }

  setVolume(volume: number): void {
    this.volume = volume
  }

  destroy(): void {
    this.pause()
    this.events = null
  }
}

describe('Phase 2: Playback Engine & Adapter Architecture', () => {
  let mockLocal: MockAdapter
  let mockYouTube: MockAdapter

  beforeEach(() => {
    playbackManager.resetForTesting()
    usePlayerStore.setState({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      errorMessage: null,
      currentTime: 0,
      duration: 0,
      volume: 1,
      isMuted: false,
    })
    useQueueStore.getState().clearQueue()

    mockLocal = new MockAdapter('local')
    mockYouTube = new MockAdapter('youtube')

    adapterRegistry.register('local', () => mockLocal)
    adapterRegistry.register('youtube', () => mockYouTube)
  })

  // (a) source switch par purana adapter stop hota hai, naya tabhi start
  it('(a) on source switch, previous adapter is paused and detached before new adapter starts', async () => {
    const localTrack: Track = {
      id: 'local-1',
      title: 'Local Track',
      artist: 'Artist',
      duration: 180,
      sourceType: 'local',
      sourceUrl: 'blob:http://localhost/test',
      createdAt: Date.now(),
    }

    const ytTrack: Track = {
      id: 'yt-1',
      title: 'YouTube Track',
      artist: 'Artist',
      duration: 240,
      sourceType: 'youtube',
      youtubeVideoId: '8UVNT4wvIGY',
      createdAt: Date.now(),
    }

    // 1. Play local track
    await playbackManager.playTrack(localTrack)
    expect(playbackManager.getActiveAdapter()).toBe(mockLocal)
    expect(mockLocal.playCalls).toBe(1)
    expect(mockLocal.pauseCalls).toBe(0)
    expect(usePlayerStore.getState().status).toBe('playing')

    // 2. Switch to YouTube track
    await playbackManager.playTrack(ytTrack)

    // Old adapter should have been paused and had its listeners detached
    expect(mockLocal.pauseCalls).toBeGreaterThanOrEqual(1)
    expect(mockLocal.events).toBeNull()

    // New adapter is now active, loaded and playing
    expect(playbackManager.getActiveAdapter()).toBe(mockYouTube)
    expect(mockYouTube.loadCalls).toBe(1)
    expect(mockYouTube.playCalls).toBe(1)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('yt-1')
  })

  // (b) purane adapter ka late ended/time event ignore hota hai
  it('(b) late events from previous adapter are ignored due to generation token', async () => {
    const track1: Track = {
      id: 'track-1',
      title: 'Track 1',
      artist: 'Artist',
      duration: 200,
      sourceType: 'local',
      createdAt: Date.now(),
    }
    const track2: Track = {
      id: 'track-2',
      title: 'Track 2',
      artist: 'Artist',
      duration: 300,
      sourceType: 'youtube',
      youtubeVideoId: 'abc1234',
      createdAt: Date.now(),
    }

    await playbackManager.playTrack(track1)
    // Capture listeners given to adapter 1
    const oldListeners = mockLocal.events
    expect(oldListeners).not.toBeNull()

    // Switch to track 2
    await playbackManager.playTrack(track2)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('track-2')
    expect(usePlayerStore.getState().currentTime).toBe(0)

    // Simulate late events arriving from old adapter
    oldListeners?.onTimeUpdate(199, 200)
    oldListeners?.onEnded()
    oldListeners?.onError('Old ghost error')

    // Verify late events did not pollute current store
    expect(usePlayerStore.getState().currentTime).toBe(0)
    expect(usePlayerStore.getState().status).not.toBe('ended')
    expect(usePlayerStore.getState().errorMessage).toBeNull()
  })

  // (c) ended exactly ek baar next() trigger karta hai
  it('(c) ended event triggers next() exactly once to advance queue', async () => {
    const track1: Track = {
      id: 'q-1',
      title: 'Queue 1',
      artist: 'Artist',
      duration: 100,
      sourceType: 'youtube',
      youtubeVideoId: 'vid1',
      createdAt: Date.now(),
    }
    const track2: Track = {
      id: 'q-2',
      title: 'Queue 2',
      artist: 'Artist',
      duration: 120,
      sourceType: 'youtube',
      youtubeVideoId: 'vid2',
      createdAt: Date.now(),
    }

    useQueueStore.getState().setQueue([track1, track2])
    const nextSpy = vi.spyOn(useQueueStore.getState(), 'next')

    await playbackManager.playTrack(track1)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('q-1')

    // Fire ended event
    mockYouTube.events?.onEnded()

    expect(nextSpy).toHaveBeenCalledTimes(1)
    expect(useQueueStore.getState().currentIndex).toBe(1)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('q-2')
  })

  // (d) onTimeUpdate kabhi track advance nahi karta, chahe currentTime >= duration ho
  it('(d) onTimeUpdate NEVER triggers track advance, even when currentTime >= duration', async () => {
    const track1: Track = {
      id: 't-1',
      title: 'Track 1',
      artist: 'Artist',
      duration: 100,
      sourceType: 'youtube',
      youtubeVideoId: 'v1',
      createdAt: Date.now(),
    }
    const track2: Track = {
      id: 't-2',
      title: 'Track 2',
      artist: 'Artist',
      duration: 100,
      sourceType: 'youtube',
      youtubeVideoId: 'v2',
      createdAt: Date.now(),
    }

    useQueueStore.getState().setQueue([track1, track2])
    const nextSpy = vi.spyOn(useQueueStore.getState(), 'next')

    await playbackManager.playTrack(track1)
    expect(useQueueStore.getState().currentIndex).toBe(0)

    // Simulate onTimeUpdate reaching and exceeding duration
    mockYouTube.events?.onTimeUpdate(100, 100)
    mockYouTube.events?.onTimeUpdate(105, 100)
    mockYouTube.events?.onTimeUpdate(120, 100)

    // Store receives time update, but track NEVER advances
    expect(usePlayerStore.getState().currentTime).toBe(120)
    expect(useQueueStore.getState().currentIndex).toBe(0)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('t-1')
    expect(nextSpy).not.toHaveBeenCalled()
  })

  // (e) error aane par store error state mein jaye aur manager aage kaam kare, freeze nahi
  it('(e) on error, store enters error state and manager continues working without freezing', async () => {
    const errorTrack: Track = {
      id: 'err-track',
      title: 'Error Track',
      artist: 'Artist',
      duration: 100,
      sourceType: 'youtube',
      youtubeVideoId: 'restricted',
      createdAt: Date.now(),
    }

    await playbackManager.playTrack(errorTrack)
    expect(usePlayerStore.getState().status).toBe('playing')

    // Emit error from adapter
    mockYouTube.events?.onError('Playback restricted by video owner.')

    expect(usePlayerStore.getState().status).toBe('error')
    expect(usePlayerStore.getState().errorMessage).toBe('Playback restricted by video owner.')

    // Verify manager does not freeze: subsequent playTrack loads and plays cleanly
    const recoverTrack: Track = {
      id: 'good-track',
      title: 'Good Track',
      artist: 'Artist',
      duration: 150,
      sourceType: 'local',
      createdAt: Date.now(),
    }

    await playbackManager.playTrack(recoverTrack)

    expect(usePlayerStore.getState().status).toBe('playing')
    expect(usePlayerStore.getState().errorMessage).toBeNull()
    expect(usePlayerStore.getState().currentTrack?.id).toBe('good-track')
  })
})

describe('BUG-001 Regression Guards: Adapter Registration & PlayerStore Error State', () => {
  it('(a) app entry registration path registers both youtube and local adapters in registry', async () => {
    // Import the registration path that main.tsx executes (src/adapters/index.ts)
    await import('../index')
    expect(adapterRegistry.has('youtube')).toBe(true)
    expect(adapterRegistry.has('local')).toBe(true)
    expect(adapterRegistry.get('youtube')).not.toBeNull()
    expect(adapterRegistry.get('local')).not.toBeNull()
  })

  it('(b) playerStore.playTrack calls load() on registered adapter, and sets clear error state when unregistered', async () => {
    const mockCustom = new MockAdapter('local')
    adapterRegistry.register('local', () => mockCustom)

    const validTrack: Track = {
      id: 'reg-track-1',
      title: 'Valid Track',
      artist: 'Artist',
      duration: 120,
      sourceType: 'local',
      createdAt: Date.now(),
    }

    // Calling via playerStore action
    await usePlayerStore.getState().playTrack(validTrack)
    expect(mockCustom.loadCalls).toBe(1)
    expect(mockCustom.loadedTrack?.id).toBe('reg-track-1')

    // Unregistered source type test
    const unregisteredTrack = {
      id: 'unreg-track',
      title: 'Unregistered Track',
      artist: 'Artist',
      duration: 120,
      sourceType: 'unknown_source' as unknown as Track['sourceType'],
      createdAt: Date.now(),
    } as Track

    await usePlayerStore.getState().playTrack(unregisteredTrack)

    // Must NOT silently return: store status MUST be error and have clear error message
    expect(usePlayerStore.getState().status).toBe('error')
    expect(usePlayerStore.getState().errorMessage).toContain('No adapter registered for source type')
  })
})

