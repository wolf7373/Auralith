import { render, screen, fireEvent, within, cleanup } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { HomeView } from '../components/views/HomeView'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import type { TrackSnapshot } from '../stores/libraryTypes'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'
import type { Track } from '../types'

const snap = (id: string, title: string): TrackSnapshot => ({
  id,
  title,
  artist: 'Arijit Singh',
  duration: 240,
  youtubeVideoId: id,
  source: 'youtube',
  createdAt: 0,
  updatedAt: 0,
})

const meta = (id: string, name: string, mime: string, addedAt: number): VaultAudioMetadata => ({
  id,
  name,
  size: 1000,
  mime,
  duration: 200,
  title: name.split('.')[0] ?? name,
  artist: 'Lata Mangeshkar',
  addedAt,
  dedupeKey: id,
})

const current: Track = { id: 'yt:k1', title: 'Kesariya', artist: 'Arijit Singh', duration: 240, sourceType: 'youtube', youtubeVideoId: 'k1' } as Track

describe('Home v2', () => {
  let playTrack: ReturnType<typeof vi.fn>
  beforeEach(() => {
    localStorage.clear()
    playTrack = vi.fn()
    usePlayerStore.setState({ currentTrack: current, isPlaying: false, currentTime: 60, duration: 240, playTrack })
    useQueueStore.setState({ queue: [], currentIndex: -1 })
    useLibraryStore.setState({
      likedTracks: [snap('a', 'Tum Hi Ho'), snap('b', 'Raabta')],
      likedTrackIds: ['a', 'b'],
      history: [{ track: snap('c', 'Channa Mereya'), playedAt: Date.now() }],
      localVaultMeta: [meta('f1', 'Old Song.mp3', 'audio/mpeg', 1), meta('f2', 'New Song.flac', 'audio/flac', 2)],
    })
  })
  afterEach(cleanup)

  it('shows search + Open file, Continue listening monolith, Play again, For you this week, Moods, and shelves in order', () => {
    render(<HomeView />)
    expect(screen.getByRole('region', { name: 'Search and open file' })).toBeInTheDocument()
    const tile = screen.getByRole('region', { name: 'Continue listening' })
    expect(within(tile).getByRole('heading', { name: 'Kesariya' })).toBeInTheDocument()
    expect(within(tile).getByRole('progressbar', { name: 'Playback position' })).toHaveAttribute('aria-valuenow', '25')
    expect(within(tile).getByText('YT')).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Kesariya', 'Play again', 'For you this week', 'Moods', 'Liked songs', 'Your files'])
  })

  it('hides Play again when history is empty and puts Search + Open file first', () => {
    usePlayerStore.setState({ currentTrack: null })
    useLibraryStore.setState({ history: [] })
    render(<HomeView />)
    expect(screen.queryByRole('region', { name: 'Continue listening' })).toBeNull()
    expect(screen.queryByRole('heading', { level: 2, name: 'Play again' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Search and open file' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('For you this week')
  })

  it('Liked songs shelf plays a card with the whole liked list queued', () => {
    render(<HomeView />)
    fireEvent.click(screen.getByRole('button', { name: 'Play Raabta' }))
    expect(useQueueStore.getState().queue.map((t) => t.id)).toEqual(['a', 'b'])
    expect(useQueueStore.getState().currentIndex).toBe(1)
    expect(playTrack).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }))
  })

  it('Your files shelf: newest first, real format chip, a drawn cover (no fake artwork)', () => {
    render(<HomeView />)
    const shelf = screen.getByRole('heading', { name: 'Your files' }).closest('section')!
    const cards = within(shelf).getAllByRole('button', { name: /^Play / })
    expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual(['Play New Song', 'Play Old Song'])
    expect(within(cards[0]!).getByText('FLAC')).toBeInTheDocument()
    expect(within(cards[1]!).getByText('MP3')).toBeInTheDocument()
    expect(cards[0]!.querySelector('img')).toBeNull()
  })

  it('hides Your files when no file is saved', () => {
    useLibraryStore.setState({ localVaultMeta: [] })
    render(<HomeView />)
    expect(screen.queryByRole('heading', { name: 'Your files' })).toBeNull()
  })

  it('Home search: ignores empty query, navigates on ~400ms debounce and on search button click', () => {
    vi.useFakeTimers()
    window.location.hash = '#/home'
    render(<HomeView />)
    const input = screen.getByLabelText('Search songs')
    const btn = screen.getByRole('button', { name: 'Search' })

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(btn)
    vi.advanceTimersByTime(500)
    expect(window.location.hash).toBe('#/home')

    fireEvent.change(input, { target: { value: 'kesariya' } })
    expect(window.location.hash).toBe('#/home')
    vi.advanceTimersByTime(400)
    expect(window.location.hash).toBe('#/search?q=kesariya')

    window.location.hash = '#/home'
    fireEvent.change(input, { target: { value: 'tum hi ho' } })
    fireEvent.click(btn)
    expect(window.location.hash).toBe('#/search?q=tum+hi+ho')
    vi.useRealTimers()
  })
})
