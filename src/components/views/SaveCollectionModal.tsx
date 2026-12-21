import { useEffect, useState } from 'react'
import type { SpotifyCollection } from '../../services/search/types'
import type { Track } from '../../types'
import { useLibraryStore, didLastPersistFail } from '../../stores/libraryStore'
import { Modal, Plus, toast } from '../ui'
import { spotifyImportTrackToTrack } from './useSpotifyImport'

interface SaveCollectionModalProps {
  open: boolean
  collection?: SpotifyCollection
  resolvedThumbs?: Record<string, string>
  defaultName?: string
  tracks?: Track[]
  onClose: () => void
}

const MAX_PLAYLIST_NAME = 80

export function SaveCollectionModal({
  open,
  collection,
  resolvedThumbs = {},
  defaultName,
  tracks: explicitTracks,
  onClose,
}: SaveCollectionModalProps) {
  const initialTitle = (defaultName ?? collection?.name ?? 'Imported Playlist').slice(0, MAX_PLAYLIST_NAME)
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const [newName, setNewName] = useState(initialTitle)

  useEffect(() => {
    if (open) setNewName(initialTitle)
  }, [open, initialTitle])

  const saveToPlaylist = (playlistId: string, createdNew: boolean) => {
    const store = useLibraryStore.getState()
    const baseTime = Date.now()
    const tracks = explicitTracks ?? (collection?.tracks || []).map((t, idx) => spotifyImportTrackToTrack(t, resolvedThumbs[t.id], baseTime + idx))
    const { addedCount, addedIds, persistFailed } = store.addTracksToPlaylist(playlistId, tracks)
    if (persistFailed) {
      if (createdNew) store.deletePlaylist(playlistId)
      toast.error("Couldn't save. Try removing an old playlist.")
      onClose()
      return
    }
    onClose()
    if (addedCount === 0) {
      toast.info('All songs already in playlist')
      return
    }
    toast.info(`Added ${addedCount} ${addedCount === 1 ? 'song' : 'songs'}`, {
      label: 'Undo',
      onClick: () => {
        const latest = useLibraryStore.getState()
        const pl = latest.playlists.find((p) => p.id === playlistId && !p.deletedAt)
        const untouchedNew = createdNew && Boolean(pl) && pl!.trackIds.length === addedIds.length && addedIds.every((id, i) => pl!.trackIds[i] === id)
        if (untouchedNew) latest.deletePlaylist(playlistId)
        else latest.removeTracksFromPlaylist(playlistId, addedIds)
      },
    })
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim().slice(0, MAX_PLAYLIST_NAME)
    if (!trimmed) return
    const store = useLibraryStore.getState()
    const prevPlaylists = store.playlists
    const pl = store.createPlaylist(trimmed)
    if (didLastPersistFail()) {
      useLibraryStore.setState({ playlists: prevPlaylists })
      toast.error("Couldn't save. Try removing an old playlist.")
      onClose()
      return
    }
    saveToPlaylist(pl.id, true)
  }

  const normalized = newName.trim().toLowerCase()
  const hasSameName = Boolean(normalized) && playlists.some((p) => p.name.trim().toLowerCase() === normalized)
  const orderedPlaylists = hasSameName
    ? [...playlists].sort((a, b) => (a.name.trim().toLowerCase() === normalized ? 0 : 1) - (b.name.trim().toLowerCase() === normalized ? 0 : 1))
    : playlists

  return (
    <Modal open={open} title="Save as playlist" onClose={onClose}>
      <div className="space-y-4 pt-1">
        <form onSubmit={handleCreate} className="space-y-2">
          <label htmlFor="save-collection-name" className="block text-xs font-medium text-[var(--text-secondary)]">
            New playlist
          </label>
          <div className="flex gap-2">
            <input
              id="save-collection-name"
              type="text"
              maxLength={MAX_PLAYLIST_NAME}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--text-inverse)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create &amp; save</span>
            </button>
          </div>
          {hasSameName && (
            <p className="text-[11px] text-[var(--text-secondary)]">Same name playlist exists</p>
          )}
        </form>

        {orderedPlaylists.length > 0 && (
          <div className="space-y-1.5 pt-3 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Add to existing playlist</p>
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
              {orderedPlaylists.map((pl) => {
                const count = pl.trackIds.length
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => saveToPlaylist(pl.id, false)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] text-left cursor-pointer transition-colors"
                  >
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{pl.name}</span>
                    <span className="text-[11px] text-[var(--text-secondary)] flex-shrink-0 tabular-nums">
                      {count} {count === 1 ? 'song' : 'songs'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
