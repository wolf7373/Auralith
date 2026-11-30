import { useState } from 'react'
import { Play, Shuffle, Plus, Edit2, Trash2, PressScale } from '../ui'
import type { Playlist } from '../../stores/libraryTypes'

function formatTotalDuration(seconds: number): string {
  if (seconds <= 0) return '0 min'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (hrs > 0) return `${hrs} hr ${mins} min`
  return `${mins} min`
}

interface PlaylistHeaderProps {
  playlist: Playlist
  totalDuration: number
  onPlayAll: () => void
  onShuffle: () => void
  onAddAllToQueue: () => void
  onRename: (newName: string) => void
  onDelete: () => void
}

export function PlaylistHeader({
  playlist,
  totalDuration,
  onPlayAll,
  onShuffle,
  onAddAllToQueue,
  onRename,
  onDelete,
}: PlaylistHeaderProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(playlist.name)

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim()) {
      onRename(editName.trim())
      setIsEditing(false)
    }
  }

  return (
    <div className="p-6 rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 flex-1 min-w-0">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--color-primary)]">
            Playlist
          </span>
          {isEditing ? (
            <form onSubmit={handleSaveRename} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-base)] border border-[var(--color-primary)] text-lg font-bold text-[var(--text-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2.5 group">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] truncate">
                {playlist.name}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setEditName(playlist.name)
                  setIsEditing(true)
                }}
                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all"
                title="Rename playlist"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <p className="text-xs text-[var(--text-secondary)]">
            {playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'track' : 'tracks'} • {formatTotalDuration(totalDuration)}
            {playlist.description && ` • ${playlist.description}`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <PressScale>
            <button
              type="button"
              onClick={onPlayAll}
              disabled={playlist.trackIds.length === 0}
              className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-2 shadow-md hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play</span>
            </button>
          </PressScale>

          <button
            type="button"
            onClick={onShuffle}
            disabled={playlist.trackIds.length === 0}
            className="p-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-white/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            title="Shuffle playlist"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onAddAllToQueue}
            disabled={playlist.trackIds.length === 0}
            className="px-3 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-white/20 flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            title="Add all to queue"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span className="hidden sm:inline">Add all to queue</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            className="p-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-rose-400 hover:border-rose-400/30 cursor-pointer ml-auto sm:ml-0"
            title="Delete playlist"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

