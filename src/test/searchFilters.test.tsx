import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SearchView } from '../components/views/SearchView'
import { useLibraryStore } from '../stores/libraryStore'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'

const meta = (id: string, name: string, title: string): VaultAudioMetadata => ({
  id,
  name,
  size: 1000,
  mime: 'audio/flac',
  duration: 200,
  title,
  artist: 'Arijit Singh',
  addedAt: 0,
  dedupeKey: id,
})

describe('Search filters and recent searches (redesign)', () => {
  beforeEach(() => {
    localStorage.clear()
    // No network in these tests: a search typed here must never leave the device.
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline in test'))))
    useLibraryStore.getState().setLocalVaultMeta([
      meta('1', 'kesariya.flac', 'Kesariya'),
      meta('2', 'tum_hi_ho.mp3', 'Tum Hi Ho'),
      meta('3', 'a.mp3', 'Apna Bana Le'),
      meta('4', 'b.mp3', 'Agar Tum Saath Ho'),
      meta('5', 'c.mp3', 'Tum Se Hi'),
    ])
  })

  afterEach(() => vi.unstubAllGlobals())

  it('Local chip lists saved files and filters them as you type, with the file format badge', () => {
    render(<SearchView />)
    fireEvent.click(screen.getByRole('button', { name: /^My files/ }))
    expect(screen.getByRole('button', { name: /^My files/ })).toHaveAttribute('aria-pressed', 'true')
    const files = () => within(screen.getByRole('region', { name: 'Your files' }))
    expect(files().getAllByRole('button', { name: /^Play / })).toHaveLength(5)

    act(() => {
      fireEvent.change(screen.getByPlaceholderText(/Search tracks/i), { target: { value: 'kesariya' } })
    })
    expect(files().getAllByRole('button', { name: /^Play / })).toHaveLength(1)
    expect(files().getByText('FLAC')).toBeInTheDocument()

    act(() => {
      fireEvent.change(screen.getByPlaceholderText(/Search tracks/i), { target: { value: 'kishore' } })
    })
    expect(screen.getByText(/No saved file matches "kishore"/)).toBeInTheDocument()
  })

  it('Local never goes to YouTube: no suggestions while typing, and Enter does not run a search', async () => {
    render(<SearchView />)
    fireEvent.click(screen.getByRole('button', { name: /^My files/ }))
    const input = screen.getByPlaceholderText(/Search tracks/i)
    act(() => {
      fireEvent.change(input, { target: { value: 'kesariya' } })
    })
    await act(() => new Promise((r) => setTimeout(r, 400))) // past the 250 ms suggestion delay
    fireEvent.keyDown(input, { key: 'Enter' })
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(fetch).not.toHaveBeenCalled()
    expect(window.location.hash).not.toContain('kesariya')
    expect(within(screen.getByRole('region', { name: 'Your files' })).getAllByRole('button', { name: /^Play / })).toHaveLength(1)
  })

  it('All shows a short preview of matching files with "See all" that switches to Local', () => {
    render(<SearchView />)
    expect(screen.queryByRole('region', { name: 'Your files' })).toBeNull()
    act(() => {
      fireEvent.change(screen.getByPlaceholderText(/Search tracks/i), { target: { value: 'arijit' } })
    })
    const preview = within(screen.getByRole('region', { name: 'Your files' }))
    expect(preview.getAllByRole('button', { name: /^Play / })).toHaveLength(3)
    fireEvent.click(preview.getByRole('button', { name: 'See all 5' }))
    expect(screen.getByRole('button', { name: /^My files/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('removes one recent search with its x and clears all with "Clear history"', () => {
    localStorage.setItem('again_gain_search_history_v1', JSON.stringify(['arijit live', 'coke studio', 'pritam']))
    render(<SearchView />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove "coke studio"' }))
    expect(screen.queryByRole('button', { name: 'coke studio' })).toBeNull()
    expect(JSON.parse(localStorage.getItem('again_gain_search_history_v1') || '[]')).toEqual(['arijit live', 'pritam'])
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }))
    expect(screen.queryByRole('region', { name: 'Recent searches' })).toBeNull()
    expect(localStorage.getItem('again_gain_search_history_v1')).toBeNull()
  })
})
