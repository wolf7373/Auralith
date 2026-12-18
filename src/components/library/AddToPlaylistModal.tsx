import { useState } from 'react'
import { Modal, Plus, Check, Toast, PressScale } from '../ui'
import { useLibraryStore } from '../../stores/libraryStore'
import type { Track } from '../../types'
import type { TrackSnapshot } from '../../stores/libraryTypes'

interface AddToPlaylistModalProps {
  open: boolean
  track: Track | TrackSnapshot | null
  onClose: () => void
}

export function AddToPlaylistModal({ open, track, onClose }: AddToPlaylistModalProps) {
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist)
  const removeTrackFromPlaylist = useLibraryStore((s) => s.removeTrackFromPlaylist)
  const createPlaylist = useLibraryStore((s) => s.createPlaylist)

  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  if (!track) return null

  const handleToggle = (playlistId: string, isCurrentlyIn: boolean) => {
    if (isCurrentlyIn) {
      removeTrackFromPlaylist(playlistId, track.id)
      Toast.info('Removed from playlist')
    } else {
      const res = addTrackToPlaylist(playlistId, track)
      if (res.duplicate) {
        Toast.info('Already in playlist')
      } else if (res.success) {
        Toast.success('Added to playlist')
      }
    }
  }

  const handleCreateNew = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newPlaylistName.trim()
    if (!trimmed) return
    const pl = createPlaylist(trimmed)
    addTrackToPlaylist(pl.id, track)
    setNewPlaylistName('')
    setIsCreating(false)
    Toast.success(`Added to ${trimmed}`)
  }

  return (
    <Modal open={open} title="Add to Playlist" onClose={onClose}>
      <div className="space-y-3 pt-1">
        <p className="text-xs text-[var(--text-secondary)] truncate">
          Song: <span className="font-semibold text-[var(--text-primary)]">{track.title}</span>
        </p>

        {/* Existing Playlists Checklist */}
        <div className="max-h-56 overflow-y-auto space-y-1 py-1 pr-1">
          {playlists.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center italic">
              No playlists found. Create one below!
            </p>
          ) : (
            playlists.map((pl) => {
              const isIn = pl.trackIds.includes(track.id)
              return (
                <div
                  key={pl.id}
                  onClick={() => handleToggle(pl.id, isIn)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer select-none transition-colors ${
                    isIn
                      ? 'bg-[var(--accent-glow-subtle)] border-[var(--color-primary)]/40 text-[var(--color-primary)]'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-xs font-medium truncate">{pl.name}</p>
                    <p className="text-[10px] text-[var(--text-secondary)]">{pl.trackIds.length} tracks</p>
                  </div>
                  <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${
                    isIn
                      ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--on-accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-base)]'
                  }`}>
                    {isIn && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* New Playlist Form */}
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          {isCreating ? (
            <form onSubmit={handleCreateNew} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="Playlist name"
                className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
              />
              <PressScale>
                <button
                  type="submit"
                  disabled={!newPlaylistName.trim()}
                  className="px-3 py-1.5 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Save
                </button>
              </PressScale>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-2.5 py-1.5 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="w-full py-2 rounded-xl border border-dashed border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-primary)]/40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>New playlist</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
