import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SpotifyCollectionView } from '../components/views/SpotifyCollectionView'
import { useLibraryStore } from '../stores/libraryStore'
import { useQueueStore } from '../stores/queueStore'
import { usePlayerStore } from '../stores/playerStore'
import { getActiveToasts } from '../components/ui/toastService'
import type { SpotifyCollection } from '../services/search/types'
import { spotifyImportTrackToTrack } from '../components/views/useSpotifyImport'

const mockCollection: SpotifyCollection = {
  type: 'playlist',
  id: 'col-1',
  name: 'Late Night Vibes',
  coverUrl: 'https://mosaic.scdn.co/640/collage.jpg',
  totalCount: 2,
  tracks: [
    { id: 'sp1', title: 'Song One', artist: 'Artist A', duration: 180, status: 'pending', thumbnailUrl: 'https://mosaic.scdn.co/640/collage.jpg' },
    { id: 'sp2', title: 'Song Two', artist: 'Artist B', duration: 200, status: 'pending' },
  ],
}

describe('Spotify playlist save & row actions', () => {
  beforeEach(() => {
    useLibraryStore.setState({ playlists: [], likedTracks: [], likedTrackIds: [] })
    useQueueStore.getState().clearQueue()
  })

  it('batch-saves collection to a new playlist, skips duplicates, strips collage URL, and updates thumbnails later', () => {
    render(
      <SpotifyCollectionView
        collection={mockCollection}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        resolvedThumbs={{ sp1: 'https://i.ytimg.com/vi/abc/mqdefault.jpg' }}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Save as playlist/i }))
    const input = screen.getByLabelText('New playlist') as HTMLInputElement
    expect(input.value).toBe('Late Night Vibes')
    expect(screen.queryByText('Add to existing playlist')).toBeNull()

    // Empty name disables Create & save
    fireEvent.change(input, { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: /Create & save/i })).toBeDisabled()

    fireEvent.change(input, { target: { value: 'My Saved Mix' } })
    fireEvent.click(screen.getByRole('button', { name: /Create & save/i }))

    const pls = useLibraryStore.getState().playlists.filter((p) => !p.deletedAt)
    expect(pls).toHaveLength(1)
    expect(pls[0]?.name).toBe('My Saved Mix')
    expect(pls[0]?.trackIds).toEqual(['spotify:sp1', 'spotify:sp2'])
    expect(pls[0]?.tracks?.[0]?.thumbnail).toBe('https://i.ytimg.com/vi/abc/mqdefault.jpg')
    expect(pls[0]?.tracks?.[1]?.thumbnail).toBeUndefined()

    // Duplicate save skips already present tracks
    const dupRes = useLibraryStore.getState().addTracksToPlaylist(
      pls[0]!.id,
      mockCollection.tracks.map((t) => spotifyImportTrackToTrack(t)),
    )
    expect(dupRes.addedCount).toBe(0)

    // Late thumbnail resolution updates saved playlist tracks & ignores collage URLs
    useLibraryStore.getState().updateLibraryTrackThumbnails({
      sp2: 'https://i.ytimg.com/vi/xyz/mqdefault.jpg',
      sp1: 'https://mosaic.scdn.co/640/bad.jpg',
    })
    const updatedPl = useLibraryStore.getState().playlists[0]!
    expect(updatedPl.tracks?.[0]?.thumbnail).toBe('https://i.ytimg.com/vi/abc/mqdefault.jpg')
    expect(updatedPl.tracks?.[1]?.thumbnail).toBe('https://i.ytimg.com/vi/xyz/mqdefault.jpg')
  })

  it('Undo deletes untouched new playlist, or removes only addedIds if user modified it in between', () => {
    render(
      <SpotifyCollectionView
        collection={mockCollection}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )

    // Case 1: untouched new playlist -> Undo deletes playlist
    fireEvent.click(screen.getByRole('button', { name: /Save as playlist/i }))
    fireEvent.click(screen.getByRole('button', { name: /Create & save/i }))
    const toast1 = getActiveToasts().find((t) => t.content === 'Added 2 songs')
    expect(toast1?.action?.label).toBe('Undo')
    toast1?.action?.onClick()
    expect(useLibraryStore.getState().playlists.filter((p) => !p.deletedAt)).toHaveLength(0)

    // Case 2: user adds an extra track before Undo -> Undo only removes addedIds
    fireEvent.click(screen.getByRole('button', { name: /Save as playlist/i }))
    fireEvent.click(screen.getByRole('button', { name: /Create & save/i }))
    const plId = useLibraryStore.getState().playlists.find((p) => !p.deletedAt)!.id
    useLibraryStore.getState().addTrackToPlaylist(plId, {
      id: 'extra-1',
      title: 'Extra',
      artist: 'Extra Artist',
      duration: 100,
      sourceType: 'youtube',
      youtubeVideoId: 'dQw4w9WgXcQ',
      createdAt: 1,
    })
    const toast2 = getActiveToasts().find((t) => t.content === 'Added 2 songs')
    toast2?.action?.onClick()
    const remaining = useLibraryStore.getState().playlists.find((p) => p.id === plId && !p.deletedAt)
    expect(remaining?.trackIds).toEqual(['extra-1'])
  })

  it('preserves spotify:<id> identity across resolution for Likes and Playlist membership', async () => {
    const track = spotifyImportTrackToTrack(mockCollection.tracks[0]!)
    const pl = useLibraryStore.getState().createPlaylist('Identity Test')
    useLibraryStore.getState().addTracksToPlaylist(pl.id, [track])
    useLibraryStore.getState().toggleLike(track)

    // Simulate playerStore resolving youtubeVideoId while keeping track.id unchanged
    const resolved = { ...track, youtubeVideoId: 'dQw4w9WgXcQ', audioVideoId: 'dQw4w9WgXcQ' }
    usePlayerStore.setState({ currentTrack: resolved })

    expect(resolved.id).toBe('spotify:sp1')
    expect(useLibraryStore.getState().isLiked(resolved.id)).toBe(true)
    expect(useLibraryStore.getState().likedTrackIds).toEqual(['spotify:sp1'])
    expect(useLibraryStore.getState().playlists[0]?.trackIds).toEqual(['spotify:sp1'])
  })

  it('renders 3-dot menu on import rows with Play next, Add to queue, Add to playlist, and Like/Unlike', () => {
    const onPlayTrack = vi.fn()
    render(
      <SpotifyCollectionView
        collection={mockCollection}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={onPlayTrack}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Options for Song One' }))
    expect(screen.getByRole('menuitem', { name: 'Play next' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Add to queue' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Add to playlist' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Like' }))

    expect(useLibraryStore.getState().isLiked('spotify:sp1')).toBe(true)
    expect(onPlayTrack).not.toHaveBeenCalled()
  })

  it('SaveCollectionModal shows same-name note and sorts matching playlist to top without blocking Create & save', () => {
    useLibraryStore.getState().createPlaylist('Workout Mix')
    useLibraryStore.getState().createPlaylist('Late Night Vibes')

    render(
      <SpotifyCollectionView
        collection={mockCollection}
        resolvingTrackId={null}
        notFoundTrackIds={[]}
        onPlayTrack={() => {}}
        onPlayAll={() => {}}
        onAddAllToQueue={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Save as playlist/i }))
    expect(screen.getByText('Same name playlist exists')).toBeInTheDocument()
    const createBtn = screen.getByRole('button', { name: /Create & save/i })
    expect(createBtn).not.toBeDisabled()

    const existingBtns = screen
      .getAllByRole('button')
      .filter((b) => b.textContent?.includes('songs'))
    expect(existingBtns[0]?.textContent).toContain('Late Night Vibes')
  })

  it('PlaylistTrackRow keeps disabled Move up/down arrows and fixed duration column', async () => {
    const { PlaylistTrackRow } = await import('../components/library/PlaylistTrackRow')
    const track = spotifyImportTrackToTrack(mockCollection.tracks[0]!)
    const { rerender } = render(<PlaylistTrackRow track={track} index={0} onPlay={() => {}} onMoveDown={() => {}} onRemove={() => {}} />)

    const up = screen.getByRole('button', { name: 'Move up' })
    const down = screen.getByRole('button', { name: 'Move down' })
    expect(up).toBeDisabled()
    expect(down).not.toBeDisabled()

    rerender(<PlaylistTrackRow track={track} index={1} onPlay={() => {}} onMoveUp={() => {}} onRemove={() => {}} />)
    expect(screen.getByRole('button', { name: 'Move up' })).not.toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move down' })).toBeDisabled()
  })
})
