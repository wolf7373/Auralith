import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  MotionConfigProvider,
  FadeSlide,
  PressScale,
  HoverLift,
  StaggerContainer,
  StaggerItem,
  Skeleton,
} from '../components/ui'
import { extractDominantColor } from '../utils/colorExtractor'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useUIStore } from '../stores/uiStore'
import { Track } from '../components/views/Track'
import { Queue } from '../components/player/Queue'
import { Seekbar } from '../components/player/Seekbar'

describe('Phase 3b Motion & Polish Tests', () => {
  beforeEach(() => {
    usePlayerStore.setState({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      isMuted: false,
    })
    useQueueStore.setState({
      queue: [],
      currentIndex: -1,
      repeatMode: 'off',
      shuffle: false,
    })
  })

  // 1. MotionConfigProvider renders children
  it('renders MotionConfigProvider with children cleanly', () => {
    render(
      <MotionConfigProvider>
        <div data-testid="motion-child">Motion Enabled Child</div>
      </MotionConfigProvider>
    )
    expect(screen.getByTestId('motion-child')).toBeInTheDocument()
    expect(screen.getByText('Motion Enabled Child')).toBeInTheDocument()
  })

  // 2. Motion components render and handle clicks
  it('renders FadeSlide, PressScale, HoverLift, and Stagger wrappers', () => {
    const handleClick = vi.fn()
    render(
      <StaggerContainer>
        <FadeSlide className="fade-test">
          <PressScale onClick={handleClick} className="press-test">
            <HoverLift className="hover-test">
              <StaggerItem>Interactive Motion Element</StaggerItem>
            </HoverLift>
          </PressScale>
        </FadeSlide>
      </StaggerContainer>
    )

    const element = screen.getByText('Interactive Motion Element')
    expect(element).toBeInTheDocument()

    // Test click on PressScale wrapper
    fireEvent.click(element)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  // 3. Skeleton shimmer component renders with classes
  it('renders Skeleton component with default and custom classes', () => {
    const { container } = render(<Skeleton className="w-32 h-8 rounded-lg" />)
    const skeletonEl = container.firstElementChild as HTMLElement
    expect(skeletonEl).toBeInTheDocument()
    expect(skeletonEl.className).toContain('w-32')
    expect(skeletonEl.className).toContain('h-8')
    expect(skeletonEl.firstElementChild?.className).toContain('animate-[shimmer_1.8s_infinite]')
  })

  // 4. Motion rendering does not mutate player or queue stores
  it('ensures animations and wrappers do not trigger any store mutations', () => {
    const playerSnapshotBefore = { ...usePlayerStore.getState() }
    const queueSnapshotBefore = { ...useQueueStore.getState() }

    render(
      <FadeSlide>
        <PressScale>
          <span>Passive Content</span>
        </PressScale>
      </FadeSlide>
    )

    const playerSnapshotAfter = { ...usePlayerStore.getState() }
    const queueSnapshotAfter = { ...useQueueStore.getState() }

    expect(playerSnapshotAfter.currentTime).toBe(playerSnapshotBefore.currentTime)
    expect(playerSnapshotAfter.status).toBe(playerSnapshotBefore.status)
    expect(playerSnapshotAfter.isPlaying).toBe(playerSnapshotBefore.isPlaying)
    expect(queueSnapshotAfter.currentIndex).toBe(queueSnapshotBefore.currentIndex)
    expect(queueSnapshotAfter.queue.length).toBe(queueSnapshotBefore.queue.length)
  })

  // 5. extractDominantColor returns fallback safely for null or invalid input
  it('extractDominantColor returns fallback color safely for null or empty input', async () => {
    const fallbackColor = 'rgba(123, 97, 255, 0.25)'

    const nullResult = await extractDominantColor(null)
    expect(nullResult).toBe(fallbackColor)

    const undefinedResult = await extractDominantColor(undefined)
    expect(undefinedResult).toBe(fallbackColor)

    const emptyResult = await extractDominantColor('')
    expect(emptyResult).toBe(fallbackColor)
  })

  // 6. Performance tier updates dataset.tier on document
  it('updates document dataset tier when setPerformanceTier is called', () => {
    useUIStore.getState().setPerformanceTier('low')
    expect(document.documentElement.dataset.tier).toBe('low')

    useUIStore.getState().setPerformanceTier('medium')
    expect(document.documentElement.dataset.tier).toBe('medium')

    useUIStore.getState().setPerformanceTier('high')
    expect(document.documentElement.dataset.tier).toBe('high')
  })

  // 7. Track and Queue render cleanly
  it('renders Track and Queue components with expected text', () => {
    const dummyTrack = {
      id: 't-test',
      title: 'Aurora Night',
      artist: 'Starlight',
      duration: 180,
      sourceType: 'youtube' as const,
      createdAt: Date.now(),
    }
    const handlePlay = vi.fn()

    render(<Track track={dummyTrack} index={0} onPlay={handlePlay} />)
    expect(screen.getByText('Aurora Night')).toBeInTheDocument()

    render(<Queue />)
    expect(screen.getByText(/No upcoming tracks in queue/i)).toBeInTheDocument()
  })

  // 8. Seekbar renders with tabular-nums and accessibility label
  it('renders Seekbar with tabular numbers for time display', () => {
    render(<Seekbar />)
    const tabularElements = document.querySelectorAll('.tabular-nums')
    expect(tabularElements.length).toBeGreaterThan(0)
  })
})
