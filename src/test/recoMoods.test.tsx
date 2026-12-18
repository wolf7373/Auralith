import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act, screen, fireEvent } from '@testing-library/react'
import type { Track } from '../types'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'

const mood = vi.hoisted(() => ({ build: vi.fn() }))
vi.mock('../services/reco/moodMix', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/reco/moodMix')>()),
  buildMoodMix: mood.build,
}))

import { HomeMoods } from '../components/views/HomeMoods'
import { clearMoodMixCache } from '../hooks/useMoodMix'

const t = (n: number): Track => ({
  id: `yt-v${n}`, title: `Song ${n}`, artist: `Artist ${n}`, duration: 200, sourceType: 'youtube', youtubeVideoId: `v${n}`, createdAt: 0,
})
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
const chip = (name: string) => screen.getByRole('button', { name })

let playTrack: ReturnType<typeof vi.fn>
beforeEach(() => {
  mood.build.mockReset()
  clearMoodMixCache()
  playTrack = vi.fn(async () => {})
  usePlayerStore.setState({ currentTrack: null, status: 'idle', playTrack: playTrack as never })
  useQueueStore.setState({ queue: [], originalQueue: [], currentIndex: -1 })
})

describe('Home mood chips', () => {
  it('loads the first mood (Chill) by default; switching moods loads the new mix and "Play all" queues it', async () => {
    mood.build.mockResolvedValue([t(10), t(11)])
    render(<HomeMoods />)
    expect(screen.getByRole('group', { name: 'Moods' })).toBeInTheDocument()
    expect(chip('Chill')).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Sad')).toHaveAttribute('aria-pressed', 'false')
    await flush()
    expect(mood.build).toHaveBeenCalledWith('chill')

    fireEvent.click(chip('Sad'))
    expect(chip('Sad')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Finding songs…')).toBeInTheDocument()
    await flush()
    expect(mood.build).toHaveBeenCalledWith('sad')
    expect(screen.getByText('2 sad songs from artists you play')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Play all' }))
    expect(useQueueStore.getState().queue.map((x) => x.id)).toEqual(['yt-v10', 'yt-v11'])
    expect(playTrack).toHaveBeenCalledWith(expect.objectContaining({ id: 'yt-v10' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play Song 11' }))
    expect(useQueueStore.getState().currentIndex).toBe(1)
  })

  it('picking the open mood again closes it; picking it later reuses the mix', async () => {
    mood.build.mockResolvedValue([t(20)])
    render(<HomeMoods />)
    await flush()
    fireEvent.click(chip('Chill'))
    expect(chip('Chill')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: 'Play Song 20' })).not.toBeInTheDocument()
    expect(screen.getByText('Pick a mood for a quick mix.')).toBeInTheDocument()
    fireEvent.click(chip('Chill'))
    expect(screen.getByRole('button', { name: 'Play Song 20' })).toBeInTheDocument()
    expect(mood.build).toHaveBeenCalledTimes(1)
  })

  it('drops a late answer for a mood that is no longer picked', async () => {
    let finishSad: (tracks: Track[]) => void = () => {}
    mood.build.mockImplementation((id: string) =>
      id === 'sad' ? new Promise<Track[]>((resolve) => { finishSad = resolve }) : Promise.resolve([t(30)])
    )
    render(<HomeMoods />)
    fireEvent.click(chip('Sad'))
    fireEvent.click(chip('Party'))
    await flush()
    expect(screen.getByRole('button', { name: 'Play Song 30' })).toBeInTheDocument()
    finishSad([t(31)])
    await flush()
    expect(chip('Party')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: 'Play Song 31' })).not.toBeInTheDocument()
  })

  it('nothing found: says so, and "Try again" builds a fresh mix', async () => {
    let focusCalls = 0
    mood.build.mockImplementation(async (id: string) => {
      if (id === 'focus') {
        focusCalls++
        return focusCalls === 1 ? [] : [t(40)]
      }
      return [t(1)]
    })
    render(<HomeMoods />)
    fireEvent.click(chip('Focus'))
    await flush()
    expect(screen.getByRole('status')).toHaveTextContent('could not be built')
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    await flush()
    expect(focusCalls).toBe(2)
    expect(screen.getByRole('button', { name: 'Play Song 40' })).toBeInTheDocument()
  })

  it('offline: says so, and builds once the connection is back', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    mood.build.mockResolvedValue([t(50)])
    render(<HomeMoods />)
    fireEvent.click(chip('Workout'))
    expect(screen.getByRole('status')).toHaveTextContent('You are offline')
    expect(mood.build).not.toHaveBeenCalled()
    online.mockReturnValue(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    await flush()
    expect(mood.build).toHaveBeenCalledWith('workout')
    expect(screen.getByRole('button', { name: 'Play Song 50' })).toBeInTheDocument()
    online.mockRestore()
  })
})
