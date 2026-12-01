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

  it('shows the Continue listening monolith with the real position, then the shelves, then quick imports', () => {
    render(<HomeView />)
    const tile = screen.getByRole('region', { name: 'Continue listening' })
    expect(within(tile).getByRole('heading', { name: 'Kesariya' })).toBeInTheDocument()
    expect(within(tile).getByRole('progressbar', { name: 'Playback position' })).toHaveAttribute('aria-valuenow', '25')
    expect(within(tile).getByText('YT')).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Kesariya', 'Play again', 'Liked songs', 'Your files', 'Quick imports'])
  })

  it('puts quick imports first when nothing has been played', () => {
    usePlayerStore.setState({ currentTrack: null })
    render(<HomeView />)
    expect(screen.queryByRole('region', { name: 'Continue listening' })).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('Quick imports')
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
})
