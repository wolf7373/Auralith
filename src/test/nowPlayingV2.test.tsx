import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import type { Track } from '../types'
import { MonolithCard } from '../components/player/MonolithCard'
import { NowPlayingHeadline } from '../components/player/NowPlayingHeadline'
import { NowPlayingActions } from '../components/player/NowPlayingActions'
import { stage, useStageFlags } from '../stage/stageState'

const yt: Track = { id: 'yt-1', title: 'Design Flow', artist: 'Some Artist - Topic', duration: 200, sourceType: 'youtube', youtubeVideoId: 'abc' } as Track
const local: Track = { id: 'local-1', title: 'My File', artist: 'Me', duration: 100, sourceType: 'local' } as Track

const handlers = () => ({ onNext: vi.fn(), onPrevious: vi.fn(), onTogglePlay: vi.fn() })

afterEach(() => {
  cleanup()
  useStageFlags.setState({ live: false })
  stage.monolith.slot = null
})

describe('Now Playing v2: the monolith card', () => {
  it('plays/pauses with Enter and Space and skips with the arrow keys', () => {
    const h = handlers()
    render(<MonolithCard track={yt} isPlaying={false} hasPrev hasNext {...h} />)
    const card = screen.getByTestId('monolith-slot')
    expect(card).toHaveAttribute('aria-label', expect.stringContaining('Tap to play'))
    fireEvent.keyDown(card, { key: 'Enter' })
    fireEvent.keyDown(card, { key: ' ' })
    expect(h.onTogglePlay).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(h.onNext).toHaveBeenCalledTimes(1)
    expect(h.onPrevious).toHaveBeenCalledTimes(1)
  })

  it('shows the flat glass card (with the cover) when the 3D stage is not running', () => {
    render(<MonolithCard track={yt} isPlaying hasPrev={false} hasNext={false} {...handlers()} />)
    const card = screen.getByTestId('monolith-slot')
    expect(card).toHaveAttribute('data-live', 'false')
    expect(card.querySelector('img')).not.toBeNull()
    expect(stage.monolith.slot).toBeNull()
  })

  it('with the stage live it is only the slot: it hands its box to the stage and takes it back on close', () => {
    useStageFlags.setState({ live: true })
    const { unmount } = render(<MonolithCard track={yt} isPlaying hasPrev hasNext {...handlers()} />)
    const card = screen.getByTestId('monolith-slot')
    expect(card).toHaveAttribute('data-live', 'true')
    expect(card.querySelector('img')).toBeNull()
    expect(stage.monolith.slot).toBe(card)
    unmount()
    expect(stage.monolith.slot).toBeNull()
  })
})

describe('Now Playing v2: headline and actions', () => {
  it('keeps the whole title in one heading for screen readers, and sets long titles smaller', () => {
    const { rerender } = render(<NowPlayingHeadline track={yt} />)
    expect(screen.getByRole('heading', { name: 'Design Flow' })).toBeInTheDocument()
    expect(screen.getByText('Some Artist')).toBeInTheDocument()
    expect(screen.getByText('YT')).toBeInTheDocument()
    const long = { ...yt, id: 'yt-2', title: 'A very long song title that goes on and on for a while' }
    rerender(<NowPlayingHeadline track={long} />)
    const drawn = document.querySelector('[aria-hidden="true"].font-display')
    expect(drawn?.className).toContain('text-[1.35rem]')
  })

  it('video switch: only for YouTube songs, and says what it will do', () => {
    const onToggle = vi.fn()
    const { rerender } = render(<NowPlayingActions track={local} isYouTube={false} isVideoShown={false} onToggleVideo={onToggle} />)
    expect(screen.getByRole('button', { name: 'Show the video' })).toBeDisabled()
    rerender(<NowPlayingActions track={yt} isYouTube isVideoShown onToggleVideo={onToggle} />)
    const btn = screen.getByRole('button', { name: 'Show the cover' })
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(btn)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
