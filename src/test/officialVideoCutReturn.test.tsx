import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { VideoVersionLyricsNotice, AUDIO_SYNC_BUTTON_TEXT } from '../components/player/VideoVersionLyricsNotice'
import { Drawer } from '../components/ui/Drawer'
import { usePlayerStore } from '../stores/playerStore'
import { useLyricsStore } from '../stores/lyricsStore'
import { playbackManager } from '../adapters/PlaybackAdapterManager'
import { adapterRegistry, type PlaybackAdapter, type PlaybackAdapterEvents } from '../adapters/types'
import {
  clearResolverCache, getOfficialVideoCut, getResolverOverride, resolveOfficialVideo, setResolverOverride,
} from '../services/playback/videoResolver'
import { setSearchInstances, resetSearchInstances } from '../services/search'
import type { Track } from '../types'

const OVERRIDES_KEY = 'again-gain-video-resolver-overrides'

// Ruaan as the queue has it: the Topic upload (258s). YRF's official "Full Song" is a 187s film cut.
const ruaan: Track = {
  id: 'yt-pZNYseeuV3g', title: 'Ruaan (feat. Arijit Singh) | Tiger 3', artist: 'Arijit Singh - Topic', duration: 258,
  sourceType: 'youtube', youtubeVideoId: 'pZNYseeuV3g', createdAt: 0,
}
const yrfFilmCut = { videoId: 'YRFruaan187', title: 'Ruaan Full Song | Tiger 3 | Salman Khan, Katrina Kaif | Pritam, Arijit Singh, Irshad Kamil', author: 'YRF', authorVerified: true, lengthSeconds: 187 }
const okJson = (items: unknown[]) => vi.fn().mockResolvedValue({ ok: true, json: async () => items })
const { playFullSongInsteadOfCut: realFullSong, setAudioOnlyForCurrentTrack: realAudioOnly } = usePlayerStore.getState()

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

const playRuaan = async (track: Track = ruaan) => {
  await act(async () => {
    await usePlayerStore.getState().playTrack(track)
  })
  return usePlayerStore.getState().currentTrack
}

describe('6.5.1: back from "Video dekho" to the full song; old override keys', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    clearResolverCache()
    resetSearchInstances()
    setSearchInstances([{ url: 'https://mock-provider.local', type: 'invidious' }])
    playbackManager.resetForTesting()
    adapterRegistry.register('youtube', () => new MockYouTube())
    usePlayerStore.setState({ currentTrack: null, status: 'idle', isEmbedBlocked: false, errorMessage: null })
    container = document.createElement('div')
    container.id = 'yt-player-container'
    document.body.appendChild(container)
  })

  afterEach(() => {
    container.remove()
    vi.unstubAllGlobals()
    usePlayerStore.setState({ playFullSongInsteadOfCut: realFullSong, setAudioOnlyForCurrentTrack: realAudioOnly })
  })

  it('Video dekho -> "Poora gaana" on the cut -> full song with chip + Video dekho again, no search, not audio-only', async () => {
    vi.stubGlobal('fetch', okJson([yrfFilmCut]))
    await playRuaan()
    render(<VideoPositionController isVideoMode={true} />)
    await act(async () => {
      fireEvent.click(screen.getByTestId('play-official-video-cut'))
      await vi.waitFor(() => expect(usePlayerStore.getState().currentTrack?.resolvedFrom).toBe('official'))
    })
    expect(screen.getByTestId('official-video-cut-chip')).toHaveTextContent('Official video (3:07) · gaana chhota hai')
    expect(screen.getByTestId('official-video-cut-chip')).toHaveClass('pointer-events-none')
    expect(screen.getByTestId('play-full-song')).toHaveClass('pointer-events-auto')
    expect(screen.queryByTestId('no-official-video-chip')).toBeNull()

    const fetchAfter = okJson([])
    vi.stubGlobal('fetch', fetchAfter)
    await act(async () => {
      fireEvent.click(screen.getByTestId('play-full-song'))
      await vi.waitFor(() => expect(usePlayerStore.getState().currentTrack?.resolvedFrom).toBe('audio'))
    })
    expect(usePlayerStore.getState().currentTrack).toMatchObject({
      youtubeVideoId: 'pZNYseeuV3g', duration: 258, officialVideoMissing: true, officialVideoCut: { videoId: 'YRFruaan187', duration: 187 },
    })
    expect(screen.getByTestId('no-official-video-chip')).toHaveTextContent('Official video 3:07 ka hai · poora gaana chal raha hai')
    expect(screen.getByTestId('play-official-video-cut')).toBeInTheDocument()
    expect(screen.queryByTestId('official-video-cut-chip')).toBeNull()
    expect(getResolverOverride(ruaan)).toBeNull() // back to auto: no permanent audio-only override
    expect(fetchAfter).not.toHaveBeenCalled() // the known verdict + cut were kept

    // Next play (reload / from the queue): still the full song with the offer.
    expect(await resolveOfficialVideo(ruaan)).toBeNull()
    expect(getOfficialVideoCut(ruaan)?.videoId).toBe('YRFruaan187')
  })

  it('the "Video dekho" choice is remembered as a cut: replaying from the queue shows "Poora gaana" again', async () => {
    vi.stubGlobal('fetch', okJson([yrfFilmCut]))
    await playRuaan()
    await act(async () => usePlayerStore.getState().playOfficialVideoCut())
    expect(getResolverOverride(ruaan)).toMatchObject({ mode: 'video', videoId: 'YRFruaan187', cut: { duration: 187 } })
    clearResolverCache() // the 6h verdict gone: the override alone still says it is a cut
    setResolverOverride(ruaan, { mode: 'video', videoId: 'YRFruaan187', title: yrfFilmCut.title, channel: 'YRF', tier: 'A', cut: { duration: 187 } })
    const again = await playRuaan()
    expect(again).toMatchObject({ resolvedFrom: 'official', youtubeVideoId: 'YRFruaan187', officialVideoCut: { videoId: 'YRFruaan187', duration: 187 } })
    render(<VideoPositionController isVideoMode={true} />)
    expect(screen.getByTestId('play-full-song')).toBeInTheDocument()
  })

  it('lyrics "Audio par chalao" on the film cut plays the full song (not audio-only); elsewhere it stays audio-only', () => {
    const fullSong = vi.fn()
    const audioOnly = vi.fn()
    const playingCut: Track = {
      ...ruaan, youtubeVideoId: 'YRFruaan187', audioVideoId: 'pZNYseeuV3g', resolvedFrom: 'official', audioDuration: 258,
      officialVideoCut: { videoId: 'YRFruaan187', title: yrfFilmCut.title, channel: 'YRF', duration: 187 },
    }
    usePlayerStore.setState({ currentTrack: playingCut, playFullSongInsteadOfCut: fullSong, setAudioOnlyForCurrentTrack: audioOnly })
    useLyricsStore.setState({ status: 'synced', videoVersionNotice: true })
    const { unmount } = render(<VideoVersionLyricsNotice />)
    fireEvent.click(screen.getByRole('button', { name: AUDIO_SYNC_BUTTON_TEXT }))
    expect(fullSong).toHaveBeenCalledTimes(1)
    expect(audioOnly).not.toHaveBeenCalled()
    unmount()

    // DARKHAAST-like: an official video that is not a chosen cut keeps the audio-only behaviour.
    usePlayerStore.setState({ currentTrack: { ...playingCut, youtubeVideoId: 'Longer00432', officialVideoCut: undefined } })
    render(<VideoVersionLyricsNotice />)
    fireEvent.click(screen.getByRole('button', { name: AUDIO_SYNC_BUTTON_TEXT }))
    expect(audioOnly).toHaveBeenCalledTimes(1)
    expect(fullSong).toHaveBeenCalledTimes(1)
    useLyricsStore.setState({ status: 'idle', videoVersionNotice: false })
  })

  it('mobile drawer: tapping a chip button over the video (inside #yt-player-container) does not close the drawer', async () => {
    const onOpenChange = vi.fn()
    render(<Drawer open={true} onOpenChange={onOpenChange}><p>now playing</p></Drawer>)
    const chipButton = document.createElement('button')
    container.appendChild(chipButton)
    await act(async () => new Promise((r) => setTimeout(r, 20))) // Radix arms its outside-pointer listener on a tick
    fireEvent.pointerDown(chipButton)
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.pointerDown(document.body) // a real outside tap still closes it
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  describe('override key migration: overrides saved under the old `id:` key still apply', () => {
    it('old "Use audio only": the queue track and the playing track both find it; full song, no chip, no search', async () => {
      window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify({ 'id:yt-pZNYseeuV3g': { mode: 'audio' } }))
      expect(getResolverOverride(ruaan)).toEqual({ mode: 'audio' })
      expect(getResolverOverride({ ...ruaan, audioVideoId: 'pZNYseeuV3g' })).toEqual({ mode: 'audio' })
      const fetchMock = okJson([yrfFilmCut])
      vi.stubGlobal('fetch', fetchMock)
      const curr = await playRuaan()
      expect(curr).toMatchObject({ resolvedFrom: 'audio', youtubeVideoId: 'pZNYseeuV3g' })
      expect(curr?.officialVideoMissing).toBeUndefined()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('old pasted video: still played', async () => {
      window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify({ 'id:yt-pZNYseeuV3g': { mode: 'video', videoId: 'Pasted00001', tier: 'A' } }))
      vi.stubGlobal('fetch', okJson([]))
      const curr = await playRuaan()
      expect(curr).toMatchObject({ resolvedFrom: 'official', youtubeVideoId: 'Pasted00001', audioVideoId: 'pZNYseeuV3g' })
      expect(curr?.officialVideoCut).toBeUndefined() // a pasted video is not a film cut: no "Poora gaana"
    })

    it('a new choice replaces the old key (it cannot shadow it)', () => {
      window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify({ 'id:yt-pZNYseeuV3g': { mode: 'audio' } }))
      setResolverOverride({ ...ruaan, audioVideoId: 'pZNYseeuV3g' }, null)
      expect(JSON.parse(window.localStorage.getItem(OVERRIDES_KEY) ?? '{}')).toEqual({})
      expect(getResolverOverride(ruaan)).toBeNull()
    })
  })
})
