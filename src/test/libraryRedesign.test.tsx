import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { LibraryView } from '../components/views/LibraryView'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useUIStore } from '../stores/uiStore'
import type { TrackSnapshot } from '../stores/libraryTypes'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'
import { groupHistoryByDay, vaultSummary, formatBytes } from '../utils/librarySummary'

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

const meta = (id: string, name: string, mime: string, size: number, addedAt = 0): VaultAudioMetadata => ({
  id,
  name,
  size,
  mime,
  duration: 200,
  title: name.split('.')[0] ?? name,
  artist: 'Lata Mangeshkar',
  addedAt,
  dedupeKey: id,
})

const DAY = 24 * 60 * 60 * 1000

describe('Library redesign', () => {
  beforeEach(() => {
    localStorage.clear()
    useUIStore.setState({ libraryTab: 'all' })
    const now = Date.now()
    useLibraryStore.setState({
      likedTracks: [snap('a', 'Kesariya'), snap('b', 'Tum Hi Ho')],
      playlists: [
        { id: 'p1', name: 'Late night drive', trackIds: ['a', 'b'], tracks: [snap('a', 'Kesariya'), snap('b', 'Tum Hi Ho')], createdAt: 0, updatedAt: 0 },
      ],
      history: [
        { track: snap('a', 'Kesariya'), playedAt: now - 60_000 },
        { track: snap('b', 'Tum Hi Ho'), playedAt: now - DAY - 60_000 },
        { track: snap('c', 'Lag Ja Gale'), playedAt: now - 5 * DAY },
      ],
    })
    useLibraryStore.getState().setLocalVaultMeta([
      meta('1', 'Lag Ja Gale.flac', 'audio/flac', 30 * 1024 * 1024),
      meta('2', 'Ghoomar.flac', 'audio/flac', 20 * 1024 * 1024),
      meta('3', 'Maahi Ve.mp3', 'audio/mpeg', 10 * 1024 * 1024),
      meta('4', 'Zehnaseeb.wav', 'audio/wav', 40 * 1024 * 1024),
    ])
  })

  it('All shows real counts in the header and on the piles, and opens Liked songs from its pile', () => {
    render(<LibraryView />)
    expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeInTheDocument()
    expect(screen.getByText('4 files, 100.0 MB on this device, 2 liked songs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Liked songs.*2 songs/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Local files.*4 files, 100\.0 MB/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Liked songs.*2 songs/ }))
    expect(useUIStore.getState().libraryTab).toBe('liked')
    expect(screen.getByRole('button', { name: 'Liked songs' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the Local files pile has the newest file on top with its real format, and its name opens Local', () => {
    // The vault lists files oldest first; the pile must put the newest on top.
    useLibraryStore.getState().setLocalVaultMeta([
      meta('1', 'Lag Ja Gale.flac', 'audio/flac', 30 * 1024 * 1024, 1000),
      meta('2', 'Ghoomar.flac', 'audio/flac', 20 * 1024 * 1024, 2000),
      meta('3', 'Maahi Ve.mp3', 'audio/mpeg', 10 * 1024 * 1024, 3000),
      meta('4', 'Zehnaseeb.wav', 'audio/wav', 40 * 1024 * 1024, 4000),
    ])
    render(<LibraryView />)
    const pile = within(screen.getByRole('region', { name: 'Local files' }))
    // Only the top card can be reached; the ones under it are hidden from screen readers.
    expect(pile.getAllByRole('button', { name: /^Play / }).map((b) => b.getAttribute('aria-label'))).toEqual(['Play Zehnaseeb'])
    const all = pile.getAllByRole('button', { hidden: true }).flatMap((b) => b.getAttribute('aria-label')?.match(/^Play .*/) ?? [])
    expect(all).toEqual(['Play Zehnaseeb', 'Play Maahi Ve', 'Play Ghoomar', 'Play Lag Ja Gale'])
    expect(within(pile.getByRole('button', { name: 'Play Zehnaseeb' })).getByText('WAV')).toBeInTheDocument()
    fireEvent.click(pile.getByRole('button', { name: /^Local files/ }))
    expect(useUIStore.getState().libraryTab).toBe('local')
  })

  it('a playlist card plays the playlist from the top', () => {
    const playSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack').mockResolvedValue()
    render(<LibraryView />)
    fireEvent.click(screen.getByRole('button', { name: 'Play Late night drive' }))
    expect(playSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
    expect(useQueueStore.getState().queue.map((t) => t.id)).toEqual(['a', 'b'])
    playSpy.mockRestore()
  })

  it('history is grouped into Today, Yesterday and Earlier', () => {
    useUIStore.setState({ libraryTab: 'history' })
    render(<LibraryView />)
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent?.split(' ')[0])
    expect(headings).toEqual(['Today', 'Yesterday', 'Earlier'])
    expect(screen.getByText('3 songs')).toBeInTheDocument()
  })
})

describe('librarySummary helpers', () => {
  it('groupHistoryByDay leaves out empty groups', () => {
    const now = new Date(2026, 10, 30, 12).getTime()
    const groups = groupHistoryByDay([{ track: snap('a', 'A'), playedAt: now - 1000 }, { track: snap('b', 'B'), playedAt: now - 3 * DAY }], now)
    expect(groups.map((g) => g.id)).toEqual(['today', 'earlier'])
  })

  it('vaultSummary adds sizes and picks the most common format; formatBytes reads small files in KB', () => {
    const s = vaultSummary([meta('1', 'a.flac', 'audio/flac', 1024), meta('2', 'b.flac', 'audio/flac', 1024), meta('3', 'c.mp3', 'audio/mpeg', 1024)])
    expect(s).toEqual({ count: 3, bytes: 3072, topFormat: 'FLAC' })
    expect(formatBytes(3072)).toBe('3 KB')
  })
})
