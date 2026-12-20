import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { usePlayerStore } from '../stores/playerStore'
import type { Track } from '../types'

const track = (id: string): Track => ({
  id: `yt-${id}`,
  title: `Song ${id}`,
  artist: 'Arijit Singh',
  duration: 200,
  sourceType: 'youtube',
  youtubeVideoId: id,
  createdAt: Date.now(),
})

// Fake YT IFrame API: YT.get('yt-player-mount') reports `yt.state` for `yt.videoId`.
const yt = { state: -1, videoId: '' }
const setYt = (state: number, videoId: string) => Object.assign(yt, { state, videoId })

const poster = () => screen.getByTestId('video-poster')
const setStore = (patch: Partial<ReturnType<typeof usePlayerStore.getState>>) =>
  act(() => usePlayerStore.setState(patch))

describe('VideoPoster: thumbnail over the video until its first frame (round 6)', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    container.id = 'yt-player-container'
    document.body.appendChild(container)
    setYt(-1, '')
    ;(window as unknown as { YT: unknown }).YT = {
      get: (id: string) =>
        id === 'yt-player-mount'
          ? { getPlayerState: () => yt.state, getVideoData: () => ({ video_id: yt.videoId }) }
          : undefined,
    }
    usePlayerStore.setState({
      currentTrack: track('AAAAAAAAAAA'),
      status: 'loading',
      isPlaying: false,
      isEmbedBlocked: false,
      errorMessage: null,
    })
  })

  afterEach(() => {
    container.remove()
    delete (window as unknown as { YT?: unknown }).YT
  })

  it('is visible while YT state != 1, hides on state 1 and does not return on buffering', () => {
    render(<VideoPositionController isVideoMode={true} />)
    expect(container).toContainElement(poster())
    expect(poster()).toHaveAttribute('data-visible', 'true')
    expect(poster()).toHaveStyle({ opacity: '1' })
    expect(poster().querySelector('img')).toHaveAttribute('src', 'https://i.ytimg.com/vi/AAAAAAAAAAA/mqdefault.jpg')

    setYt(3, 'AAAAAAAAAAA')
    setStore({ status: 'loading' }) // YT state 3, no frame yet
    expect(poster()).toHaveAttribute('data-visible', 'true')

    setYt(1, 'AAAAAAAAAAA')
    setStore({ status: 'playing', isPlaying: true }) // YT state 1 (adapter maps 1 -> 'playing')
    expect(poster()).toHaveAttribute('data-visible', 'false')
    expect(poster()).toHaveStyle({ opacity: '0', transition: 'opacity 200ms ease-out' })

    setYt(3, 'AAAAAAAAAAA')
    setStore({ status: 'loading', isPlaying: false }) // buffering after a frame was shown
    expect(poster()).toHaveAttribute('data-visible', 'false')

    setStore({ currentTrack: track('BBBBBBBBBBB') }) // next track: poster again until its own state 1
    expect(poster()).toHaveAttribute('data-visible', 'true')
    setYt(1, 'BBBBBBBBBBB')
    setStore({ status: 'playing', isPlaying: true })
    expect(poster()).toHaveAttribute('data-visible', 'false')
  })

  it('ignores an optimistic store "playing" until the player itself reports state 1', () => {
    usePlayerStore.setState({ status: 'paused' })
    render(<VideoPositionController isVideoMode={true} />)
    setStore({ status: 'playing', isPlaying: true }) // NowPlayingView's optimistic write, player not loaded
    expect(poster()).toHaveAttribute('data-visible', 'true')
    setYt(-1, 'AAAAAAAAAAA')
    setStore({ currentTime: 0 })
    expect(poster()).toHaveAttribute('data-visible', 'true')
    setYt(1, 'AAAAAAAAAAA')
    setStore({ currentTime: 0.25 }) // no status transition: still 'playing'
    expect(poster()).toHaveAttribute('data-visible', 'false')
  })

  it('shows the poster (not a black box) after reload: paused, player not loaded', () => {
    usePlayerStore.setState({ status: 'paused' })
    render(<VideoPositionController isVideoMode={true} />)
    expect(poster()).toHaveAttribute('data-visible', 'true')
    expect(poster()).toHaveClass('pointer-events-none')
  })

  it('keeps the poster and the embed-blocked message on error 101/150', () => {
    render(<VideoPositionController isVideoMode={true} />)
    setYt(1, 'AAAAAAAAAAA')
    setStore({ status: 'playing', isPlaying: true, errorMessage: 'YouTube error 150' })
    expect(poster()).toHaveAttribute('data-visible', 'true')
    expect(screen.getByTestId('poster-embed-blocked')).toHaveTextContent('Video unavailable here — playing audio')
  })

  it('renders nothing in audio mode', () => {
    render(<VideoPositionController isVideoMode={false} />)
    expect(screen.queryByTestId('video-poster')).not.toBeInTheDocument()
  })
})
