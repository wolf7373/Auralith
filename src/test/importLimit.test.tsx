import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SpotifyCollectionView } from '../components/views/SpotifyCollectionView'
import { SearchResultsList } from '../components/views/SearchResultsList'
import { useLibraryStore } from '../stores/libraryStore'
import { getActiveToasts, removeToast } from '../components/ui/toastService'
import { runWithImportLimit } from '../services/search/importConcurrency'
import { fetchPlaylistPage } from '../services/search/linkParser'
import { setSearchInstances, resetSearchInstances } from '../services/search/instances'
import type { SpotifyCollection } from '../services/search/types'

describe('Import limit, pagination, concurrency & storage safety', () => {
  beforeEach(() => {
    useLibraryStore.setState({ playlists: [], likedTracks: [], likedTrackIds: [] })
    getActiveToasts().forEach((t) => removeToast(t.id))
    resetSearchInstances()
  })

  it('SpotifyCollectionView shows "Showing the first 100 songs" only when totalCount > 100', () => {
    const under: SpotifyCollection = {
      type: 'playlist',
      id: 'c1',
      name: 'Small Mix',
      totalCount: 2,
      tracks: [
        { id: '1', title: 'A', artist: 'X', duration: 100, status: 'pending' },
        { id: '2', title: 'B', artist: 'Y', duration: 100, status: 'pending' },
      ],
    }
    const { rerender } = render(
      <SpotifyCollectionView
        collection={under}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )
    expect(screen.getByText('2 songs')).toBeInTheDocument()
    expect(screen.queryByText('Showing the first 100 songs')).toBeNull()

    rerender(
      <SpotifyCollectionView
        collection={{ ...under, totalCount: 150 }}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )
    expect(screen.getByText('2 songs')).toBeInTheDocument()
    expect(screen.getByText('Showing the first 100 songs')).toBeInTheDocument()
  })

  it('SearchResultsList disables playlist actions while loading more pages and shows over-500 note when done', () => {
    const results = [
      {
        id: 'yt-1',
        title: 'Song 1',
        artist: 'Artist 1',
        duration: 120,
        sourceType: 'youtube' as const,
        youtubeVideoId: 'aaaaaaaaaaa',
        createdAt: 1,
      },
    ]
    const { rerender } = render(
      <SearchResultsList
        results={results}
        playlistImportMeta={{ isLoadingMore: true, over500: false }}
        onPlayIndex={() => {}}
        onAddToQueue={() => {}}
        onPlayNext={() => {}}
      />,
    )
    expect(screen.getByText('Loading more songs...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Loading\.\.\./i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Add all to queue/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Save as playlist/i })).toBeDisabled()

    rerender(
      <SearchResultsList
        results={results}
        playlistImportMeta={{ isLoadingMore: false, over500: true }}
        onPlayIndex={() => {}}
        onAddToQueue={() => {}}
        onPlayNext={() => {}}
      />,
    )
    expect(screen.getByText('Showing the first 500 songs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Play all/i })).not.toBeDisabled()
  })

  it('rolls back memory and shows friendly error without "Added N songs" when localStorage is full', async () => {
    const col: SpotifyCollection = {
      type: 'playlist',
      id: 'c-full',
      name: 'Big Mix',
      totalCount: 1,
      tracks: [{ id: 's1', title: 'Song 1', artist: 'Artist', duration: 120, status: 'pending' }],
    }
    const existingPl = useLibraryStore.getState().createPlaylist('Existing')
    render(
      <SpotifyCollectionView
        collection={col}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )

    const quotaErr = new DOMException('Quota exceeded', 'QuotaExceededError')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quotaErr
    })

    try {
      fireEvent.click(screen.getByRole('button', { name: /Save as playlist/i }))
      fireEvent.click(screen.getByRole('button', { name: /Existing/i }))

      // Memory must roll back (0 tracks added)
      const pl = useLibraryStore.getState().playlists.find((p) => p.id === existingPl.id)
      expect(pl?.trackIds).toEqual([])

      // Wait for async dynamic toast import
      await vi.waitFor(() => {
        const toasts = getActiveToasts()
        expect(toasts.some((t) => t.content === "Couldn't save. Try removing an old playlist.")).toBe(true)
        expect(toasts.some((t) => /Added \d+ song/i.test(t.content))).toBe(false)
      })
    } finally {
      spy.mockRestore()
    }
  })

  it('shared import concurrency pool enforces max 4 concurrent tasks and skips aborted tasks', async () => {
    let active = 0
    let peak = 0
    const tasks = Array.from({ length: 10 }, () =>
      runWithImportLimit(async () => {
        active++
        peak = Math.max(peak, active)
        await new Promise((r) => setTimeout(r, 15))
        active--
        return 1
      }),
    )
    const ac = new AbortController()
    ac.abort()
    await expect(runWithImportLimit(async () => 2, ac.signal)).rejects.toThrow()
    await Promise.all(tasks)
    expect(peak).toBeLessThanOrEqual(4)
  })

  it('fetchPlaylistPage fetches ?page=2 from Invidious', async () => {
    setSearchInstances([{ url: 'https://inv.example', type: 'invidious' }])
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        videos: [{ videoId: 'bbbbbbbbbbb', title: 'Page 2 Song', author: 'Artist', lengthSeconds: 180 }],
      }),
    })
    vi.stubGlobal('fetch', fetchSpy)
    const res = await fetchPlaylistPage('PL123', 2)
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://inv.example/api/v1/playlists/PL123?page=2',
      expect.any(Object),
    )
    expect(res.tracks).toHaveLength(1)
    vi.unstubAllGlobals()
  })
})
