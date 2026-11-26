import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { usePlayerStore } from '../stores/playerStore'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../adapters/types'
import { clearResolverCache, setOverrideAudioOnly, setResolverOverride } from '../services/playback/videoResolver'
import { setSearchInstances, resetSearchInstances } from '../services/search'
import type { Track } from '../types'

const CHIP_TEXT = 'Official video nahi mila · poora gaana chal raha hai'

const topic: Track = {
  id: 'yt-pZNYseeuV3g',
  title: 'Ruaan (feat. Arijit Singh) | Tiger 3',
  artist: 'Arijit Singh - Topic',
  duration: 258,
  sourceType: 'youtube',
  youtubeVideoId: 'pZNYseeuV3g',
  createdAt: 0,
}

class MockYouTube implements PlaybackAdapter {
  readonly sourceType = 'youtube' as const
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

const chip = () => screen.queryByTestId('no-official-video-chip')

describe('NoOfficialVideoChip: full song plays when no official video is found (round 7)', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    container.id = 'yt-player-container'
    document.body.appendChild(container)
    usePlayerStore.setState({ currentTrack: null, status: 'idle', isPlaying: false, isEmbedBlocked: false, errorMessage: null })
  })

  afterEach(() => {
    container.remove()
    vi.unstubAllGlobals()
  })

  it('shows the chip over the poster (not a black box) on the video box, click-through, z-index from a token', () => {
    usePlayerStore.setState({ currentTrack: { ...topic, resolvedFrom: 'audio', officialVideoMissing: true }, status: 'paused' })
    render(<VideoPositionController isVideoMode={true} />)
    expect(container).toContainElement(chip())
    expect(chip()).toHaveTextContent(CHIP_TEXT)
    expect(chip()).toHaveClass('pointer-events-none')
    expect(chip()).toHaveStyle({ zIndex: 'var(--z-video-chip)' })
    expect(screen.getByTestId('video-poster')).toHaveAttribute('data-visible', 'true')
    expect(screen.getByTestId('video-poster').querySelector('img')).toHaveAttribute('src', 'https://i.ytimg.com/vi/pZNYseeuV3g/mqdefault.jpg')
  })

  it('no chip for an official video, a user-chosen audio only, an embed-blocked fallback, or audio mode', () => {
    usePlayerStore.setState({ currentTrack: { ...topic, youtubeVideoId: 'offVideo001', audioVideoId: topic.youtubeVideoId, resolvedFrom: 'official' } })
    const { unmount } = render(<VideoPositionController isVideoMode={true} />)
    expect(chip()).toBeNull()
    act(() => usePlayerStore.setState({ currentTrack: { ...topic, resolvedFrom: 'audio' } })) // "Use audio only"
    expect(chip()).toBeNull()
    act(() => usePlayerStore.setState({ currentTrack: { ...topic, resolvedFrom: 'audio', officialVideoMissing: true }, isEmbedBlocked: true }))
    expect(chip()).toBeNull()
    unmount()

    usePlayerStore.setState({ isEmbedBlocked: false })
    render(<VideoPositionController isVideoMode={false} />)
    expect(chip()).toBeNull()
  })

  describe('playTrack sets officialVideoMissing', () => {
    beforeEach(() => {
      clearResolverCache()
      resetSearchInstances()
      setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])
      playbackManager.resetForTesting()
      adapterRegistry.register('youtube', () => new MockYouTube())
    })

    const playWith = async (items: unknown[]) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => items }))
      await act(async () => {
        await usePlayerStore.getState().playTrack(topic)
      })
      return usePlayerStore.getState().currentTrack
    }

    it('true when every candidate is rejected (only a 187s film cut exists)', async () => {
      const curr = await playWith([{ videoId: 'YRFruaan187', title: 'Ruaan Full Song | Tiger 3', author: 'YRF', authorVerified: true, lengthSeconds: 187 }])
      expect(curr?.resolvedFrom).toBe('audio')
      expect(curr?.youtubeVideoId).toBe('pZNYseeuV3g')
      expect(curr?.officialVideoMissing).toBe(true)
    })

    it('not set when an official video is found, or when the user chose audio only', async () => {
      const found = await playWith([{ videoId: 'YRFfull0256', title: 'Ruaan Full Song | Tiger 3', author: 'YRF', authorVerified: true, lengthSeconds: 256 }])
      expect(found?.resolvedFrom).toBe('official')
      expect(found?.officialVideoMissing).toBeUndefined()
      expect(found?.audioDuration).toBe(258) // the song's length, kept while the video's replaces duration

      setOverrideAudioOnly(topic)
      const audioOnly = await playWith([])
      expect(audioOnly?.resolvedFrom).toBe('audio')
      expect(audioOnly?.officialVideoMissing).toBeUndefined()
    })

    // Round 8 timeout path: the search proxy never answers. The resolver aborts its own lookups at 3s; if a
    // fetch ignores the abort, playTrack's 6s withTimeout gives up. Either way the full song plays with the chip.
    describe('timeout', () => {
      afterEach(() => vi.useRealTimers())

      const playHeld = async (fetchImpl: (url: string, init?: RequestInit) => Promise<Response>, ms: number) => {
        vi.useFakeTimers()
        vi.stubGlobal('fetch', vi.fn(fetchImpl))
        await act(async () => {
          const playing = usePlayerStore.getState().playTrack(topic)
          await vi.advanceTimersByTimeAsync(ms - 1)
          expect(usePlayerStore.getState().currentTrack?.officialVideoMissing).toBeUndefined() // still resolving
          await vi.advanceTimersByTimeAsync(1)
          await playing
        })
        return usePlayerStore.getState().currentTrack
      }

      // Fan-out waves: the resolver stops waiting on its own 3s abort even if a fetch ignores it (withTimeout(6000)
      // stays as the outer guard), so the same outcome now arrives at 3s instead of 6s.
      it('requests held and deaf to abort: the resolver still gives up at 3s, audio plays, officialVideoMissing true', async () => {
        const curr = await playHeld(() => new Promise<Response>(() => {}), 3000)
        expect(curr).toMatchObject({ resolvedFrom: 'audio', youtubeVideoId: 'pZNYseeuV3g', officialVideoMissing: true })
        expect(window.localStorage.getItem('again-gain-video-resolver-cache') ?? '').not.toContain(topic.id) // retried next play
      })

      it('held requests that honour the abort: the resolver gives up at 3s, same outcome', async () => {
        const abortable = (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
          })
        const curr = await playHeld(abortable, 3000)
        expect(curr).toMatchObject({ resolvedFrom: 'audio', youtubeVideoId: 'pZNYseeuV3g', officialVideoMissing: true })
      })
    })

    // Main Tera Boyfriend, round 7 browser run: the instance listed 3M-9ELwSYRo as "Arijit Singh" (verified),
    // YouTube's player reported its channel as "Arijit Singh - Topic" (static art, 277s).
    const mtb: Track = { ...topic, id: 'yt-EaJV10DCnEM', youtubeVideoId: 'EaJV10DCnEM', title: 'Main Tera Boyfriend (From "Raabta")', artist: 'Arijit Singh', duration: 277 }
    const topicPick = { videoId: '3M-9ELwSYRo', title: 'Main Tera Boyfriend', author: 'Arijit Singh', authorVerified: true, lengthSeconds: 277 }
    const playMtb = async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [topicPick] }))
      await act(async () => {
        await usePlayerStore.getState().playTrack(mtb)
      })
      expect(usePlayerStore.getState().currentTrack).toMatchObject({ resolvedFrom: 'official', youtubeVideoId: '3M-9ELwSYRo' })
    }

    it('an "official" pick that YouTube reports as a "- Topic" art track keeps playing as the full song, with the chip', async () => {
      await playMtb()
      render(<VideoPositionController isVideoMode={true} />)
      act(() => usePlayerStore.getState().updateTrackMeta(mtb.id, { title: 'Main Tera Boyfriend', artist: 'Arijit Singh' }))
      await new Promise((r) => setTimeout(r, 20))
      expect(usePlayerStore.getState().currentTrack?.resolvedFrom).toBe('official') // a real channel name: unchanged
      expect(chip()).toBeNull()

      act(() => usePlayerStore.getState().updateTrackMeta(mtb.id, { title: 'Main Tera Boyfriend', artist: 'Arijit Singh - Topic' }))
      await vi.waitFor(() => expect(chip()).toHaveTextContent(CHIP_TEXT))
      expect(usePlayerStore.getState().currentTrack).toMatchObject({ resolvedFrom: 'audio', officialVideoMissing: true, youtubeVideoId: '3M-9ELwSYRo' })
      expect(JSON.parse(window.localStorage.getItem('again-gain-video-resolver-cache') ?? '{}')[mtb.id]).toEqual({ none: expect.any(Number), cut: null })
    })

    it('a video the user pasted is left alone even when it is a "- Topic" upload', async () => {
      await playMtb()
      const current = usePlayerStore.getState().currentTrack as Track
      setResolverOverride(current, { mode: 'video', videoId: '3M-9ELwSYRo' })
      act(() => usePlayerStore.getState().updateTrackMeta(mtb.id, { artist: 'Arijit Singh - Topic' }))
      await new Promise((r) => setTimeout(r, 20))
      expect(usePlayerStore.getState().currentTrack?.resolvedFrom).toBe('official')
      expect(usePlayerStore.getState().currentTrack?.officialVideoMissing).toBeUndefined()
      setResolverOverride(current, null)
    })
  })
})
