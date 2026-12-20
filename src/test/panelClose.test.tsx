import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Dock } from '../components/dock/Dock'
import { PlayerBarRightControls } from '../components/player/PlayerBarRightControls'
import { VideoPositionController } from '../components/player/VideoPositionController'
import { useUIStore } from '../stores/uiStore'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import type { Track } from '../types'

const trackA: Track = {
  id: 'yt-1',
  title: 'Song A',
  artist: 'Artist A',
  duration: 180,
  sourceType: 'youtube',
  youtubeVideoId: 'dQw4w9WgXcQ',
  createdAt: 1,
}

const trackB: Track = {
  id: 'yt-2',
  title: 'Song B',
  artist: 'Artist B',
  duration: 200,
  sourceType: 'youtube',
  youtubeVideoId: '9bZkp7q19f0',
  createdAt: 2,
}

describe('Right panel close & reopen', () => {
  beforeEach(() => {
    window.localStorage.removeItem('again-gain-dock-open')
    useUIStore.setState({ activeTab: 'home', isQueueOpen: true })
    usePlayerStore.setState({ currentTrack: trackA, status: 'playing', isPlaying: true })
    useQueueStore.getState().setQueue([trackA, trackB], 0)
  })

  it('closes panel on X click, persists state, marks panel inert, and stays closed on track change', () => {
    render(<Dock isVideoMode={false} onToggleVideoMode={() => {}} />)
    const dock = screen.getByLabelText('Player Dock')
    expect(dock).toHaveAttribute('aria-hidden', 'false')

    fireEvent.click(screen.getByTestId('close-dock-button'))

    expect(useUIStore.getState().isQueueOpen).toBe(false)
    expect(window.localStorage.getItem('again-gain-dock-open')).toBe('0')
    expect(dock).toHaveAttribute('aria-hidden', 'true')
    expect(dock.inert).toBe(true)

    // Changing track must not auto-open the closed panel
    usePlayerStore.setState({ currentTrack: trackB })
    expect(useUIStore.getState().isQueueOpen).toBe(false)
  })

  it('Queue button shows "Open queue" and upcoming dot only when closed with upcoming tracks', () => {
    useUIStore.setState({ isQueueOpen: false })
    const { rerender } = render(
      <PlayerBarRightControls
        volume={80}
        isMuted={false}
        isVideoMode={false}
        isQueueOpen={false}
        onVolumeChange={() => {}}
        onToggleMute={() => {}}
        onToggleVideoMode={() => {}}
        onToggleQueue={() => useUIStore.getState().setIsQueueOpen(true)}
      />,
    )

    const btn = screen.getByTestId('toggle-queue-button')
    expect(btn).toHaveAttribute('aria-label', 'Open queue')
    expect(screen.getByTestId('queue-upcoming-dot')).toBeInTheDocument()

    // When queue has no upcoming tracks, dot hides
    useQueueStore.getState().setQueue([trackA], 0)
    rerender(
      <PlayerBarRightControls
        volume={80}
        isMuted={false}
        isVideoMode={false}
        isQueueOpen={false}
        onVolumeChange={() => {}}
        onToggleMute={() => {}}
        onToggleVideoMode={() => {}}
        onToggleQueue={() => {}}
      />,
    )
    expect(screen.queryByTestId('queue-upcoming-dot')).toBeNull()
  })

  it('keeps #yt-player-container off-view at 200x112 (not 0x0 or display:none) when panel is closed in video mode', () => {
    const ytContainer = document.createElement('div')
    ytContainer.id = 'yt-player-container'
    document.body.appendChild(ytContainer)
    try {
      Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
      useUIStore.setState({ activeTab: 'home', isQueueOpen: false })
      render(<VideoPositionController isVideoMode={true} />)
      expect(ytContainer.style.width).toBe('200px')
      expect(ytContainer.style.height).toBe('112px')
      expect(ytContainer.style.display).not.toBe('none')
      expect(ytContainer.style.visibility).not.toBe('hidden')
    } finally {
      ytContainer.remove()
    }
  })

  it('handles localStorage failure gracefully without throwing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded')
    })
    expect(() => useUIStore.getState().setIsQueueOpen(false)).not.toThrow()
    expect(useUIStore.getState().isQueueOpen).toBe(false)
    spy.mockRestore()
  })
})
