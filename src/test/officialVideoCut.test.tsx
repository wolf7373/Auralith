import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { usePlayerStore } from '../stores/playerStore'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../adapters/types'
import { clearResolverCache, getOfficialVideoCut, getResolverOverride, resolveOfficialVideo } from '../services/playback/videoResolver'
import { setSearchInstances, resetSearchInstances } from '../services/search'
import { pickLyricsForPlayback, type LrclibResponse } from '../services/lyrics'
import type { Track } from '../types'

const CACHE_KEY = 'again-gain-video-resolver-cache'

// Ruaan: the full song plays from its Topic upload (258s); YRF's official "Full Song" is a 187s film cut.
const ruaan: Track = {
  id: 'yt-pZNYseeuV3g', title: 'Ruaan (feat. Arijit Singh) | Tiger 3', artist: 'Arijit Singh - Topic', duration: 258,
  sourceType: 'youtube', youtubeVideoId: 'pZNYseeuV3g', createdAt: 0,
}
const yrfFilmCut = { videoId: 'YRFruaan187', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif | Pritam, Arijit Singh, Irshad Kamil', author: 'YRF', authorVerified: true, lengthSeconds: 187 }
const results = [
  { videoId: 'Reupload190', title: 'Ruaan Full Song | Tiger 3 | Arijit Singh', author: 'Synux', lengthSeconds: 190 }, // untrusted, no "official video"
  yrfFilmCut,
  { videoId: 'YRFlyric258', title: 'Ruaan Song | Lyrical | Tiger 3 | Salman Khan, Katrina Kaif', author: 'YRF', authorVerified: true, lengthSeconds: 258 },
]
const okJson = (items: unknown[]) => vi.fn().mockResolvedValue({ ok: true, json: async () => items })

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

describe('"Video dekho": an official video rejected only for its length (Ruaan film cut)', () => {
  beforeEach(() => {
    clearResolverCache()
    resetSearchInstances()
    setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])
  })
  afterEach(() => vi.unstubAllGlobals())

  it('resolver: still "no official video" (full song first), but remembers the YRF cut with the verdict', async () => {
    vi.stubGlobal('fetch', okJson(results))
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    const cut = { videoId: 'YRFruaan187', title: yrfFilmCut.title, channel: 'YRF', duration: 187 }
    expect(getOfficialVideoCut(ruaan)).toEqual(cut)
    expect(JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? '{}')[ruaan.id]).toMatchObject({ cut })

    vi.resetModules() // a reload: the module's memory is gone, the stored verdict is read back
    const fresh = await import('../services/playback/videoResolver')
    expect(fresh.getOfficialVideoCut(ruaan)).toEqual(cut)
  })

  it('resolver: no cut offered for an untrusted re-upload without "official video" in its title', async () => {
    vi.stubGlobal('fetch', okJson([results[0]]))
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(getOfficialVideoCut(ruaan)).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? '{}')[ruaan.id]).toMatchObject({ cut: null })
  })

  it('a "no video" verdict stored before this change (no cut field) is resolved again, so the cut is found', async () => {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ [ruaan.id]: { none: Date.now() } }))
    const fetchMock = okJson(results)
    vi.stubGlobal('fetch', fetchMock)
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(fetchMock).toHaveBeenCalled()
    expect(getOfficialVideoCut(ruaan)?.videoId).toBe('YRFruaan187')
  })

  it('chip shows the length and "Video dekho"; one click plays the official cut and remembers it', async () => {
    const container = document.createElement('div')
    container.id = 'yt-player-container'
    document.body.appendChild(container)
    playbackManager.resetForTesting()
    adapterRegistry.register('youtube', () => new MockYouTube())
    usePlayerStore.setState({ currentTrack: null, status: 'idle', isEmbedBlocked: false, errorMessage: null })
    vi.stubGlobal('fetch', okJson(results))
    await act(async () => {
      await usePlayerStore.getState().playTrack(ruaan)
    })
    expect(usePlayerStore.getState().currentTrack).toMatchObject({ resolvedFrom: 'audio', youtubeVideoId: 'pZNYseeuV3g', officialVideoMissing: true })

    render(<VideoPositionController isVideoMode={true} />)
    const chip = screen.getByTestId('no-official-video-chip')
    expect(chip).toHaveTextContent('Official video 3:07 ka hai · poora gaana chal raha hai')
    expect(chip).toHaveClass('pointer-events-none') // the note stays click-through, only the button takes clicks
    expect(screen.getByTestId('play-official-video-cut')).toHaveClass('pointer-events-auto')

    const fetchAfter = okJson([])
    vi.stubGlobal('fetch', fetchAfter)
    await act(async () => {
      fireEvent.click(screen.getByTestId('play-official-video-cut'))
      await vi.waitFor(() => expect(usePlayerStore.getState().currentTrack?.resolvedFrom).toBe('official'))
    })
    expect(usePlayerStore.getState().currentTrack).toMatchObject({
      youtubeVideoId: 'YRFruaan187', audioVideoId: 'pZNYseeuV3g', audioDuration: 258, officialVideoMissing: undefined,
    })
    expect(screen.queryByTestId('no-official-video-chip')).toBeNull()
    expect(getResolverOverride(ruaan)).toMatchObject({ mode: 'video', videoId: 'YRFruaan187' })
    expect((await resolveOfficialVideo(ruaan))?.videoId).toBe('YRFruaan187') // next play: the remembered choice
    expect(fetchAfter).not.toHaveBeenCalled()
    container.remove()
  })

  it('lyrics: the shorter cut gets the "Video version" note (audio LRC kept) unless LRCLIB has one timed for it', () => {
    const lrc = '[00:12.10]meraa ruaan-ruaan\n[00:18.40]ab tere naan likhanaa\n[00:24.00]mainne pehle jo'
    const audio258: LrclibResponse = { id: 7, trackName: 'Ruaan (From "Tiger 3")', artistName: 'Pritam, Arijit Singh', duration: 258, syncedLyrics: lrc }
    const playingCut: Track = { ...ruaan, artist: 'Arijit Singh', youtubeVideoId: 'YRFruaan187', audioVideoId: 'pZNYseeuV3g', resolvedFrom: 'official', audioDuration: 258 }
    expect(pickLyricsForPlayback([audio258], playingCut, 187, false)).toMatchObject({ videoVersionNotice: true })
    const cutTimed: LrclibResponse = { ...audio258, id: 8, duration: 188, syncedLyrics: '[00:05.00]meraa ruaan-ruaan\n[00:11.30]ab tere\n[00:17.00]mainne' }
    const pick = pickLyricsForPlayback([audio258, cutTimed], playingCut, 187, false)
    expect(pick).toMatchObject({ videoVersionNotice: false })
    expect(pick.candidate?.id).toBe(8)
  })
})
