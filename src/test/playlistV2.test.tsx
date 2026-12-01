import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { PlaylistView } from '../components/views/PlaylistView'
import { SearchInputBar } from '../components/views/SearchInputBar'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useUIStore } from '../stores/uiStore'
import { pulse } from '../motion/stageMotion'
import type { Playlist, TrackSnapshot } from '../stores/libraryTypes'

vi.mock('../motion/stageMotion', async (load) => ({ ...(await load<typeof import('../motion/stageMotion')>()), pulse: vi.fn() }))

const snap = (id: string, title: string): TrackSnapshot => ({ id, title, artist: 'Arijit Singh', duration: 240, youtubeVideoId: id, source: 'youtube', createdAt: 0, updatedAt: 0 })
const songs = [snap('a', 'Kesariya'), snap('b', 'Tum Hi Ho'), snap('c', 'Channa Mereya')]
const playlist = (tracks: TrackSnapshot[]): Playlist => ({ id: 'pl1', name: 'Raat ke gaane', trackIds: tracks.map((t) => t.id), tracks, createdAt: 0, updatedAt: 0 })

function open(tracks: TrackSnapshot[]) {
  useLibraryStore.setState({ playlists: [playlist(tracks)] })
  useUIStore.setState({ activePlaylistId: 'pl1' })
}

describe('Playlist page v2', () => {
  beforeEach(() => {
    usePlayerStore.setState({ currentTrack: null })
  })
  afterEach(cleanup)

  it('shows the big name as the page heading with the Hindi line and the song count', () => {
    open(songs)
    render(<PlaylistView />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Raat ke gaane')
    expect(screen.getByText('प्लेलिस्ट').getAttribute('lang')).toBe('hi')
    expect(screen.getByText(/^3 songs, 12 min/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rename playlist' })).toBeTruthy()
  })

  it('Play queues the whole playlist from the top', () => {
    open(songs)
    const playTrack = vi.fn(async () => {})
    usePlayerStore.setState({ playTrack } as never)
    render(<PlaylistView />)
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(useQueueStore.getState().queue.map((t) => t.title)).toEqual(['Kesariya', 'Tum Hi Ho', 'Channa Mereya'])
    expect(playTrack).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
  })

  it('marks the song that is playing', () => {
    open(songs)
    usePlayerStore.setState({ currentTrack: { id: 'b', title: 'Tum Hi Ho', artist: 'Arijit Singh', sourceType: 'youtube', createdAt: 0 } } as never)
    render(<PlaylistView />)
    const row = (title: string) => screen.getByRole('button', { name: `Play ${title}` }).closest('[draggable]')!
    expect(row('Tum Hi Ho').className).toContain('border-[var(--aura-1)]/50')
    expect(row('Kesariya').className).not.toContain('border-[var(--aura-1)]/50')
  })

  it('an empty playlist offers a way to Search, and Play is off', () => {
    open([])
    render(<PlaylistView />)
    expect(screen.getByRole('button', { name: 'Search songs' })).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Play' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('Search typing pulls the stage specks', () => {
  afterEach(cleanup)

  it('a key in the search field starts the pull; clearing the field does not', () => {
    render(<SearchInputBar query="" isLoading={false} suggestions={[]} onChangeQuery={() => {}} onSearch={() => {}} />)
    const field = screen.getByRole('textbox')
    fireEvent.change(field, { target: { value: 'arijit' } })
    expect(pulse).toHaveBeenCalledTimes(1)
    fireEvent.change(field, { target: { value: '' } })
    expect(pulse).toHaveBeenCalledTimes(1)
  })
})
