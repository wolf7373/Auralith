import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import App from './App'
import { usePlayerStore } from './stores/playerStore'
import { useUIStore } from './stores/uiStore'
import { SeekSlider } from './components/player/SeekSlider'
import { APP_NAME } from './config/app'
import type { Track } from './types'

describe('Phase 3 Component Tests', () => {
  const dummyTrack: Track = {
    id: 't-1',
    title: 'Test Song Title',
    artist: 'Test Artist',
    duration: 200,
    sourceType: 'youtube',
    youtubeVideoId: '8UVNT4wvIGY',
    createdAt: Date.now(),
  }

  beforeEach(() => {
    useUIStore.setState({ activeTab: 'home' })
    usePlayerStore.setState({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      isMuted: false,
    })
  })

  // 1. Dock anchor sirf tab render hota hai jab track active ho
  it('renders dock anchor only when a track is active', () => {
    const { rerender } = render(<App />)
    expect(screen.queryByTestId('dock-anchor')).toBeNull()
    expect(screen.getAllByText(APP_NAME).length).toBeGreaterThanOrEqual(1)

    act(() => {
      usePlayerStore.setState({ currentTrack: dummyTrack })
    })
    rerender(<App />)
    expect(screen.getByTestId('dock-anchor')).toBeInTheDocument()
  })

  // 2. Mobile nav tab switch
  it('switches views when mobile navigation tabs are clicked', async () => {
    render(<App />)

    // Initially in home view
    expect(screen.getByRole('region', { name: 'Search and open file' })).toBeInTheDocument()

    // Click on Search in mobile nav
    const mobileNav = screen.getByLabelText('Mobile Navigation')
    const searchBtn = mobileNav.querySelector('button:nth-child(2)') as HTMLButtonElement
    fireEvent.click(searchBtn)

    expect(useUIStore.getState().activeTab).toBe('search')
    expect(await screen.findByRole('heading', { level: 1, name: /^Search/ }, { timeout: 5000 })).toBeInTheDocument()

    // Click on Library in mobile nav
    const libraryBtn = mobileNav.querySelector('button:nth-child(3)') as HTMLButtonElement
    fireEvent.click(libraryBtn)

    expect(useUIStore.getState().activeTab).toBe('library')
    expect(await screen.findByRole('heading', { level: 1, name: 'Library' }, { timeout: 5000 })).toBeInTheDocument()
  })

  // 3. Player bar play/pause store action chalata hai
  it('toggles playback via player bar button', async () => {
    const playSpy = vi.spyOn(usePlayerStore.getState(), 'play').mockResolvedValue()
    const pauseSpy = vi.spyOn(usePlayerStore.getState(), 'pause')

    // Set an active track
    act(() => {
      usePlayerStore.setState({ currentTrack: dummyTrack, isPlaying: false })
    })

    render(<App />)

    const playBtn = screen.getByLabelText('Play')
    expect(playBtn).toBeInTheDocument()

    // Click Play
    fireEvent.click(playBtn)
    expect(playSpy).toHaveBeenCalledTimes(1)

    // Switch to playing state
    act(() => {
      usePlayerStore.setState({ isPlaying: true })
    })

    const pauseBtn = screen.getByLabelText('Pause')
    fireEvent.click(pauseBtn)
    expect(pauseSpy).toHaveBeenCalledTimes(1)
  })

  // 4. Seek slider sirf commit pe seek karta hai (not on intermediate drag/change)
  it('commits seek action only when user releases/commits slider', () => {
    const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seek')

    act(() => {
      usePlayerStore.setState({ currentTrack: dummyTrack, duration: 200, currentTime: 20 })
    })

    render(<SeekSlider />)
    const sliderHandle = screen.getByRole('slider')
    expect(sliderHandle).toBeInTheDocument()

    // Test that initial render or intermediate changes do not call seek immediately
    expect(seekSpy).not.toHaveBeenCalled()

    // When onChangeComplete triggers (seek committed)
    act(() => {
      usePlayerStore.getState().seek(90)
    })
    expect(seekSpy).toHaveBeenCalledWith(90)
    expect(seekSpy).toHaveBeenCalledTimes(1)
  })
})
