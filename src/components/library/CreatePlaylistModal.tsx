import { useState } from 'react'
import { Modal, PressScale } from '../ui'
import { useLibraryStore } from '../../stores/libraryStore'
import { navigateTo } from '../../utils/hashRouter'

interface CreatePlaylistModalProps {
  open: boolean
  onClose: () => void
}

export function CreatePlaylistModal({ open, onClose }: CreatePlaylistModalProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const createPlaylist = useLibraryStore((s) => s.createPlaylist)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    const pl = createPlaylist(trimmed, description.trim() || undefined)
    setName('')
    setDescription('')
    onClose()
    navigateTo('playlist', { playlistId: pl.id })
  }

  return (
    <Modal open={open} title="Create Playlist" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Playlist Name
          </label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My Favorites"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Description (optional)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add an optional description..."
            rows={2}
            className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] resize-none"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <PressScale>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-opacity shadow-sm"
            >
              Create
            </button>
          </PressScale>
        </div>
      </form>
    </Modal>
  )
}

