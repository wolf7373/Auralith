import { useState } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { navigateTo } from '../../utils/hashRouter'
import { PlaylistHeader } from '../library/PlaylistHeader'
import { PlaylistTrackRow } from '../library/PlaylistTrackRow'
import { Modal, Search, Toast } from '../ui'
import { BackButton } from '../library/PlaylistBackButton'
import { snapshotToTrack } from '../../stores/libraryTypes'
import type { Track } from '../../types'

export function PlaylistView() {
  const activePlaylistId = useUIStore((s) => s.activePlaylistId)
  const playlist = useLibraryStore((s) =>
    s.playlists.find((p) => p.id === activePlaylistId && !p.deletedAt)
  )
  const renamePlaylist = useLibraryStore((s) => s.renamePlaylist)
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist)
  const removeTrack = useLibraryStore((s) => s.removeTrackFromPlaylist)
  const reorderTracks = useLibraryStore((s) => s.reorderPlaylistTracks)

  const playTrack = usePlayerStore((s) => s.playTrack)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const setQueue = useQueueStore((s) => s.setQueue)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  if (!playlist) {
    return (
      <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-4">
        <BackButton label="Back to Library" />
        <div className="p-8 rounded-[28px] glass text-center text-sm text-[var(--text-secondary)]">
          Playlist not found or has been deleted.
        </div>
      </div>
    )
  }

  const tracks: Track[] = (playlist.tracks || []).map(snapshotToTrack)
  const totalDuration = tracks.reduce((acc, t) => acc + (t.duration || 0), 0)

  const handlePlayAll = () => {
    if (tracks.length === 0) return
    setQueue(tracks, 0)
    if (tracks[0]) void playTrack(tracks[0])
  }

  const handleShuffle = () => {
    if (tracks.length === 0) return
    setQueue(tracks, 0)
    useQueueStore.getState().setShuffle(true)
    const currentQueue = useQueueStore.getState().queue
    if (currentQueue[0]) void playTrack(currentQueue[0])
  }

  const handleAddAllToQueue = () => {
    for (const t of tracks) addToQueue(t)
    Toast.success(`Added ${tracks.length} tracks to queue`)
  }

  const handleDelete = () => {
    deletePlaylist(playlist.id)
    setShowDeleteConfirm(false)
    Toast.info('Playlist deleted')
    navigateTo('library', { libraryTab: 'playlists' })
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-8">
      <BackButton label="Library" />

      <PlaylistHeader
        playlist={playlist}
        totalDuration={totalDuration}
        onPlayAll={handlePlayAll}
        onShuffle={handleShuffle}
        onAddAllToQueue={handleAddAllToQueue}
        onRename={(name) => renamePlaylist(playlist.id, name)}
        onDelete={() => setShowDeleteConfirm(true)}
      />

      <div className="space-y-2">
        {tracks.length === 0 ? (
          <div className="p-8 rounded-[28px] glass flex flex-col items-center gap-4 text-center">
            <p className="text-sm text-[var(--text-secondary)]">This playlist is empty. Find songs in Search and pick &quot;Add to playlist&quot; from a song&apos;s menu.</p>
            <button
              type="button"
              onClick={() => navigateTo('search')}
              className="h-12 px-6 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Search songs
            </button>
          </div>
        ) : (
          tracks.map((t, idx) => (
            <PlaylistTrackRow
              key={`${t.id}-${idx}`}
              track={t}
              index={idx}
              active={t.id === currentId}
              isPlaying={t.id === currentId && isPlaying}
              onPlay={() => void playTrack(t)}
              onMoveUp={idx > 0 ? () => reorderTracks(playlist.id, idx, idx - 1) : undefined}
              onMoveDown={idx < tracks.length - 1 ? () => reorderTracks(playlist.id, idx, idx + 1) : undefined}
              onRemove={() => removeTrack(playlist.id, t.id)}
              onDragStart={() => setDraggedIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (draggedIdx !== null && draggedIdx !== idx) {
                  reorderTracks(playlist.id, draggedIdx, idx)
                  setDraggedIdx(null)
                }
              }}
            />
          ))
        )}
      </div>

      <Modal open={showDeleteConfirm} title="Delete Playlist" onClose={() => setShowDeleteConfirm(false)}>
        <div className="space-y-4 pt-2">
          <p className="text-sm text-[var(--text-secondary)]">
            Are you sure you want to delete <strong className="text-[var(--text-primary)]">{playlist.name}</strong>?
          </p>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowDeleteConfirm(false)} className="h-11 px-5 rounded-full text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-glass)] cursor-pointer">
              Cancel
            </button>
            <button type="button" onClick={handleDelete} className="h-11 px-5 rounded-full bg-[var(--color-danger)] text-[var(--on-accent)] text-sm font-semibold hover:brightness-110 cursor-pointer">
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
