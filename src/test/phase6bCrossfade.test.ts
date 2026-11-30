// Phase 6b: crossfade between local songs (SPEC A10), never on YouTube (REG-06).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { LocalAudioAdapter, NEAR_END_WINDOW } from '../adapters/LocalAudioAdapter'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../adapters/types'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import { peekNaturalNext, planCrossfade, __setVolumeCheck } from '../services/playback/crossfadePlan'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useSleepStore } from '../stores/sleepStore'
import type { Track } from '../types'

const local = (n: number, extra: Partial<Track> = {}): Track => ({
  id: `local-${n}`,
  title: `Song ${n}`,
  artist: 'A',
  duration: 200,
  sourceType: 'local',
  sourceUrl: `blob:http://localhost/song${n}`,
  createdAt: 0,
  ...extra,
})
const yt = (n: number): Track => ({ id: `yt-${n}`, title: `YT ${n}`, artist: 'B', duration: 200, sourceType: 'youtube', youtubeVideoId: `vid${n}`, createdAt: 0 })

describe('peek and plan', () => {
  const q = (queue: Track[], currentIndex: number, repeatMode: 'off' | 'all' | 'one' = 'off', shuffle = false) => ({ queue, currentIndex, repeatMode, shuffle })

  it('peeks the song next() would start, without moving the queue', () => {
    const list = [local(1), local(2), yt(3)]
    expect(peekNaturalNext(q(list, 0), true)?.id).toBe('local-2')
    expect(peekNaturalNext(q(list, 2), true)).toBeNull() // end, repeat off
    expect(peekNaturalNext(q(list, 2, 'all'), true)?.id).toBe('local-1')
    expect(peekNaturalNext(q(list, 2, 'all', true), true)).toBeNull() // a new shuffle cycle is random: no guess
    expect(peekNaturalNext(q(list, 0, 'one'), true)).toBeNull()
    expect(peekNaturalNext(q([local(1), yt(2), local(3)], 0), false)?.id).toBe('local-3') // offline skips YouTube
  })

  it('plans only local → local, long enough, not on repeat-one or sleep "end of track"', () => {
    useSleepStore.setState({ option: 'off' })
    useQueueStore.setState({ queue: [local(1), local(2), yt(3)], currentIndex: 0, repeatMode: 'off', shuffle: false })
    expect(planCrossfade(6, 5.5, 200)).toEqual({ trackId: 'local-2', seconds: 5.5 })
    expect(planCrossfade(0, 5, 200)).toBeNull() // off
    expect(planCrossfade(6, 5, 10)).toBeNull() // a 10 s clip plays out
    useQueueStore.setState({ currentIndex: 1 })
    expect(planCrossfade(6, 5, 200)).toBeNull() // next is YouTube (REG-06)
    useQueueStore.setState({ currentIndex: 0, repeatMode: 'one' })
    expect(planCrossfade(6, 5, 200)).toBeNull()
    useQueueStore.setState({ repeatMode: 'off' })
    useSleepStore.setState({ option: 'end_of_track' })
    expect(planCrossfade(6, 5, 200)).toBeNull()
    useSleepStore.setState({ option: 'off' })
    useQueueStore.setState({ queue: [yt(1), local(2)], currentIndex: 0 })
    expect(planCrossfade(6, 5, 200)).toBeNull() // a YouTube song never fades out
    useQueueStore.setState({ queue: [local(1), local(2)], currentIndex: 0 })
    __setVolumeCheck(false) // iPhone/iPad: audio.volume cannot be set, so songs would only overlap
    expect(planCrossfade(6, 5, 200)).toBeNull()
    __setVolumeCheck(null)
    expect(planCrossfade(6, 5, 200)).not.toBeNull()
  })
})

describe('queue: offline natural end', () => {
  it('starts the next vault song through playerStore (so its file is loaded first)', () => {
    const original = usePlayerStore.getState().playTrack
    const playTrack = vi.fn(async () => {})
    usePlayerStore.setState({ playTrack })
    const online = vi.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(false)
    try {
      useSleepStore.setState({ option: 'off' })
      const vaultSong: Track = { id: 'local:3', title: 'Song 3', artist: 'A', duration: 200, sourceType: 'local', localFileId: '3', createdAt: 0 }
      useQueueStore.setState({ queue: [yt(1), yt(2), vaultSong], currentIndex: 0, repeatMode: 'off', shuffle: false })
      expect(useQueueStore.getState().next()).toBeNull()
      expect(playTrack).toHaveBeenCalledWith(vaultSong)
      expect(useQueueStore.getState().currentIndex).toBe(2)
      useQueueStore.setState({ currentIndex: 0 })
      expect(useQueueStore.getState().next(true)?.id).toBe('local:3') // a manual skip still returns the song
      expect(playTrack).toHaveBeenCalledTimes(1)
    } finally {
      online.mockRestore()
      usePlayerStore.setState({ playTrack: original })
    }
  })
})

describe('LocalAudioAdapter crossfade (two elements, equal power)', () => {
  const readyState = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'readyState')!
  const setPaused = (el: HTMLMediaElement, v: boolean) => Object.defineProperty(el, 'paused', { configurable: true, get: () => v })
  const setTimes = (el: HTMLMediaElement, current: number, duration: number) => {
    Object.defineProperty(el, 'currentTime', { configurable: true, writable: true, value: current })
    Object.defineProperty(el, 'duration', { configurable: true, get: () => duration })
  }
  let playSpy: ReturnType<typeof vi.spyOn>
  const events = () => ({ onStateChange: vi.fn(), onTimeUpdate: vi.fn(), onEnded: vi.fn(), onError: vi.fn(), onNearEnd: vi.fn() })

  beforeEach(() => {
    vi.useFakeTimers()
    playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
      setPaused(this, false)
      return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
      setPaused(this, true)
    })
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => 4 })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', readyState)
  })

  async function playing(volume = 0.8) {
    const a = new LocalAudioAdapter()
    const ev = events()
    a.setEventListeners(ev)
    await a.load(local(1))
    a.setVolume(volume)
    await a.play()
    const first = a.getMediaElement()
    setTimes(first, 196, 200)
    return { a, ev, first }
  }

  it('starts the next song on the other element at 0 and fades with constant power', async () => {
    const { a, first } = await playing()
    await a.crossfadeTo(local(2), 4, 0.8)
    const second = a.getMediaElement()
    expect(second).not.toBe(first)
    expect(a.getMediaElements()).toEqual([second, first])
    expect(second.src).toContain('song2')
    expect(second.volume).toBeCloseTo(0)
    expect(first.volume).toBeCloseTo(0.8)
    vi.advanceTimersByTime(2000)
    expect(second.volume).toBeCloseTo(0.8 * Math.SQRT1_2, 2)
    expect(first.volume ** 2 + second.volume ** 2).toBeCloseTo(0.64, 3) // equal power: no dip in the middle
    vi.advanceTimersByTime(2100)
    expect(second.volume).toBeCloseTo(0.8)
    expect(first.paused).toBe(true)
    expect(first.getAttribute('src')).toBeNull() // the finished song is released
  })

  it("the outgoing song's ended and time never reach the listeners", async () => {
    const { a, ev, first } = await playing()
    await a.crossfadeTo(local(2), 4, 0.8)
    ev.onTimeUpdate.mockClear()
    first.dispatchEvent(new Event('ended'))
    first.dispatchEvent(new Event('timeupdate'))
    expect(ev.onEnded).not.toHaveBeenCalled()
    expect(ev.onTimeUpdate).not.toHaveBeenCalled()
    a.getMediaElement().dispatchEvent(new Event('timeupdate'))
    expect(ev.onTimeUpdate).toHaveBeenCalledTimes(1)
  })

  it('pause, seek or a manual load during the fade stop the old song at once', async () => {
    for (const act of ['pause', 'seek', 'load'] as const) {
      const { a, first } = await playing()
      await a.crossfadeTo(local(2), 4, 0.8)
      vi.advanceTimersByTime(1000)
      if (act === 'pause') a.pause()
      if (act === 'seek') a.seek(30)
      if (act === 'load') await a.load(local(3))
      expect(first.paused).toBe(true)
      expect(first.getAttribute('src')).toBeNull()
      expect(a.getMediaElement().volume).toBeCloseTo(0.8) // the remaining song is at full volume
      vi.advanceTimersByTime(5000)
      expect(a.getMediaElement().volume).toBeCloseTo(0.8)
    }
  })

  it('volume and mute during the fade apply to both songs', async () => {
    const { a, first } = await playing()
    await a.crossfadeTo(local(2), 4, 0.8)
    a.setVolume(0)
    vi.advanceTimersByTime(100)
    expect(first.volume).toBe(0)
    expect(a.getMediaElement().volume).toBe(0)
  })

  it('a vault file gets its own object URL, revoked when its song is done', async () => {
    const urls = ['blob:one', 'blob:two']
    const saved = { create: URL.createObjectURL, revoke: URL.revokeObjectURL }
    const revoke = vi.fn()
    URL.createObjectURL = vi.fn(() => urls.shift()!)
    URL.revokeObjectURL = revoke
    try {
      const a = new LocalAudioAdapter()
      await a.load(local(1, { localFile: new Blob(['a']) }))
      await a.play()
      setTimes(a.getMediaElement(), 196, 200)
      await a.crossfadeTo(local(2, { localFile: new Blob(['b']) }), 4, 1)
      expect(revoke).not.toHaveBeenCalled() // both songs still sound
      vi.advanceTimersByTime(4100)
      expect(revoke).toHaveBeenCalledWith('blob:one')
      expect(revoke).not.toHaveBeenCalledWith('blob:two')
    } finally {
      URL.createObjectURL = saved.create
      URL.revokeObjectURL = saved.revoke
    }
  })

  it('second element refused (WebKit per-element unlock): the next song switches on the first element', async () => {
    const { a, ev, first } = await playing()
    const second = a.getMediaElements()[1]!
    playSpy.mockImplementationOnce(() => Promise.reject(new Error('NotAllowedError')))
    await a.crossfadeTo(local(2), 4, 0.8)
    expect(a.getMediaElement()).toBe(first)
    expect(first.src).toContain('song2')
    expect(first.paused).toBe(false)
    expect(first.volume).toBeCloseTo(0.8)
    expect(second.getAttribute('src')).toBeNull()
    expect(ev.onError).not.toHaveBeenCalled()
    ev.onTimeUpdate.mockClear()
    first.dispatchEvent(new Event('timeupdate'))
    second.dispatchEvent(new Event('timeupdate'))
    expect(ev.onTimeUpdate).toHaveBeenCalledTimes(1) // listeners are back on the element that plays, only there
  })

  it('both elements refused: the error is reported like a normal blocked play', async () => {
    const { a, ev } = await playing()
    playSpy.mockImplementation(() => Promise.reject(new Error('NotAllowedError')))
    await expect(a.crossfadeTo(local(2), 4, 0.8)).rejects.toThrow(/Autoplay blocked/)
    expect(ev.onError).toHaveBeenCalled()
  })

  it('a seek while the next song loads keeps its start (no stuck loading)', async () => {
    const { a, first } = await playing()
    const second = a.getMediaElements()[1]!
    Object.defineProperty(second, 'readyState', { configurable: true, get: () => 0 })
    const done = a.crossfadeTo(local(2), 4, 0.8)
    a.seek(3)
    expect(first.paused).toBe(true) // the seek ended the old song
    second.dispatchEvent(new Event('canplay'))
    await done
    expect(second.paused).toBe(false)
    expect(second.volume).toBeCloseTo(0.8)
  })

  it('pause while the next song loads cancels its start', async () => {
    const { a } = await playing()
    const second = a.getMediaElements()[1]!
    Object.defineProperty(second, 'readyState', { configurable: true, get: () => 0 })
    const done = a.crossfadeTo(local(2), 4, 0.8)
    a.pause()
    second.dispatchEvent(new Event('canplay'))
    await done
    expect(second.paused).toBe(true)
  })

  it('an old song that is already over gives no slow fade-in from silence', async () => {
    const { a, first } = await playing()
    setTimes(first, 200, 200)
    await a.crossfadeTo(local(2), 6, 0.8)
    expect(a.getMediaElement().volume).toBeCloseTo(0.8)
    expect(first.getAttribute('src')).toBeNull()
  })

  it(`near end is reported only in the last ${NEAR_END_WINDOW} s and only while playing`, async () => {
    const { a, ev } = await playing()
    const el = a.getMediaElement()
    setTimes(el, 100, 200)
    el.dispatchEvent(new Event('timeupdate'))
    expect(ev.onNearEnd).not.toHaveBeenCalled()
    setTimes(el, 195, 200)
    el.dispatchEvent(new Event('timeupdate'))
    expect(ev.onNearEnd).toHaveBeenCalledWith(5, 200)
    a.pause()
    ev.onNearEnd.mockClear()
    el.dispatchEvent(new Event('timeupdate')) // a seek into the end while paused
    expect(ev.onNearEnd).not.toHaveBeenCalled()
  })
})

class FakeAdapter implements PlaybackAdapter {
  events: PlaybackAdapterEvents | null = null
  loads: string[] = []
  fades: Array<[string, number, number]> = []
  crossfadeTo?: (t: Track, s: number, v: number) => Promise<void>
  constructor(readonly sourceType: 'local' | 'youtube') {
    if (sourceType === 'local') {
      this.crossfadeTo = async (t, s, v) => {
        this.fades.push([t.id, s, v])
        this.events?.onStateChange('playing')
      }
    }
  }
  setEventListeners(e: PlaybackAdapterEvents | null) {
    this.events = e
  }
  volumes: number[] = []
  gate: Promise<void> | null = null
  async load(t: Track) {
    this.loads.push(t.id)
    if (this.gate) await this.gate
  }
  async play() {
    this.events?.onStateChange('playing')
  }
  pause() {}
  seek() {}
  setVolume(v: number) {
    this.volumes.push(v)
  }
  destroy() {}
}

describe('manager: near end → crossfade into the next local song', () => {
  let loc: FakeAdapter
  let tube: FakeAdapter
  // Like queue items from the vault: no blob yet, so the hand-off waits for the vault lookup (an async gap)
  const list = [local(1), local(2), yt(3)]

  beforeEach(async () => {
    playbackManager.resetForTesting()
    loc = new FakeAdapter('local')
    tube = new FakeAdapter('youtube')
    adapterRegistry.register('local', () => loc)
    adapterRegistry.register('youtube', () => tube)
    useSettingsStore.setState({ crossfadeSeconds: 6 })
    useSleepStore.setState({ option: 'off' })
    useQueueStore.setState({ queue: list, currentIndex: 0, repeatMode: 'off', shuffle: false })
    await playbackManager.playTrack(list[0]!)
  })

  it('starts the next song with a fade and advances the queue once', async () => {
    const first = loc.events!
    first.onNearEnd!(5, 200)
    first.onEnded() // the old song may still end before the hand-off: it must not skip a second time
    await vi.waitFor(() => expect(loc.fades).toEqual([['local-2', 5, 1]]))
    expect(useQueueStore.getState().currentIndex).toBe(1)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('local-2')
    expect(loc.loads).toEqual(['local-1']) // no hard reload of the next song
  })

  it("during the hand-off the old song's time, state and errors never land on the next song", async () => {
    const first = loc.events!
    first.onTimeUpdate(193, 200)
    first.onNearEnd!(5, 200)
    expect(usePlayerStore.getState().currentTrack?.id).toBe('local-2') // shown at once, vault lookup still running
    first.onTimeUpdate(194, 200)
    first.onStateChange('paused')
    first.onError('stray')
    expect(usePlayerStore.getState().currentTime).not.toBe(194)
    expect(usePlayerStore.getState().status).toBe('loading')
    expect(usePlayerStore.getState().errorMessage).toBeNull()
    await vi.waitFor(() => expect(loc.fades).toHaveLength(1))
    expect(usePlayerStore.getState().currentTime).toBe(0)
    expect(usePlayerStore.getState().status).toBe('playing')
  })

  it('a hand-off for another song, or one that came too late, loads normally', async () => {
    const first = loc.events!
    const original = usePlayerStore.getState().playTrack
    const handed: Track[] = []
    usePlayerStore.setState({ playTrack: async (t: Track) => void handed.push(t) })
    try {
      first.onNearEnd!(5, 200)
      expect(handed.map((t) => t.id)).toEqual(['local-2'])
      await playbackManager.playTrack(local(9)) // the user picked another song first
      await playbackManager.playTrack(handed[0]!)
      expect(loc.fades).toEqual([])
      expect(loc.loads).toEqual(['local-1', 'local-9', 'local-2'])
    } finally {
      usePlayerStore.setState({ playTrack: original })
    }
  })

  it('a hand-off older than 5 s loads normally', async () => {
    const first = loc.events!
    const original = usePlayerStore.getState().playTrack
    const handed: Track[] = []
    usePlayerStore.setState({ playTrack: async (t: Track) => void handed.push(t) })
    const now = Date.now()
    try {
      first.onNearEnd!(5, 200)
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 6000)
      await playbackManager.playTrack(handed[0]!)
      clock.mockRestore()
      expect(loc.fades).toEqual([])
      expect(loc.loads).toEqual(['local-1', 'local-2'])
    } finally {
      usePlayerStore.setState({ playTrack: original })
    }
  })

  it('crossfade off: mute during a load stays muted (volume read after the load)', async () => {
    useSettingsStore.setState({ crossfadeSeconds: 0 })
    let open!: () => void
    tube.gate = new Promise<void>((r) => (open = r))
    const started = playbackManager.playTrack(yt(3))
    playbackManager.setMuted(true)
    open()
    await started
    expect(tube.volumes.at(-1)).toBe(0)
    playbackManager.setMuted(false)
  })

  it('crossfade off: near end does nothing, the real end advances with a normal load', async () => {
    useSettingsStore.setState({ crossfadeSeconds: 0 })
    loc.events!.onNearEnd!(5, 200)
    expect(useQueueStore.getState().currentIndex).toBe(0)
    loc.events!.onEnded()
    await vi.waitFor(() => expect(loc.loads).toEqual(['local-1', 'local-2']))
    expect(loc.fades).toEqual([])
  })

  it('waits until the chosen length is left', () => {
    loc.events!.onNearEnd!(10, 200)
    expect(useQueueStore.getState().currentIndex).toBe(0)
  })

  it('no early start on repeat-one or sleep "end of track"', () => {
    useQueueStore.setState({ repeatMode: 'one' })
    loc.events!.onNearEnd!(5, 200)
    expect(useQueueStore.getState().currentIndex).toBe(0)
    useQueueStore.setState({ repeatMode: 'off' })
    useSleepStore.setState({ option: 'end_of_track' })
    loc.events!.onNearEnd!(4, 200) // already decided for this song: still nothing
    expect(useQueueStore.getState().currentIndex).toBe(0)
    expect(loc.fades).toEqual([])
  })

  it('next song on YouTube: no fade, hard switch at the real end (REG-06)', async () => {
    useQueueStore.setState({ currentIndex: 1 })
    await playbackManager.playTrack(list[1]!)
    loc.events!.onNearEnd!(5, 200)
    expect(useQueueStore.getState().currentIndex).toBe(1)
    loc.events!.onEnded()
    await vi.waitFor(() => expect(tube.loads).toEqual(['yt-3']))
    expect(loc.fades).toEqual([])
  })
})
