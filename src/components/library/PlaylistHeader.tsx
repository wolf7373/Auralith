import { useState } from 'react'
import { Play, Shuffle, ListPlus, Edit2, Trash2 } from '../ui'
import type { Playlist } from '../../stores/libraryTypes'
import { PlaylistCover } from './PlaylistCard'

function formatTotalDuration(seconds: number): string {
  if (seconds <= 0) return '0 min'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (hrs > 0) return `${hrs} hr ${mins} min`
  return `${mins} min`
}

/** Long names get a smaller size so they stay within two lines. */
const nameSize = (name: string) =>
  name.length > 20 ? 'text-[1.6rem] md:text-[2.1rem]' : name.length > 12 ? 'text-[2rem] md:text-[2.6rem]' : 'text-[2.5rem] md:text-[3.5rem]'

const GLASS_BTN =
  'h-12 rounded-full glass flex items-center justify-center gap-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors'

interface PlaylistHeaderProps {
  playlist: Playlist
  totalDuration: number
  onPlayAll: () => void
  onShuffle: () => void
  onAddAllToQueue: () => void
  onRename: (newName: string) => void
  onDelete: () => void
}

/** Playlist hero: the song-collage cover glowing in the aura, the big name (tap the pencil to rename), and the actions. */
export function PlaylistHeader({ playlist, totalDuration, onPlayAll, onShuffle, onAddAllToQueue, onRename, onDelete }: PlaylistHeaderProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(playlist.name)
  const count = playlist.trackIds.length
  const empty = count === 0

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim()) {
      onRename(editName.trim())
      setIsEditing(false)
    }
  }

  return (
    <header className="flex flex-col md:flex-row md:items-end gap-6 md:gap-8">
      <div className="w-52 h-52 md:w-60 md:h-60 shrink-0 self-center md:self-auto rounded-[32px] overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-[0_30px_80px_-30px_var(--aura-1)]">
        <PlaylistCover playlist={playlist} />
      </div>

      <div className="min-w-0 flex-1 space-y-5">
        <div className="min-w-0">
          {isEditing ? (
            <form onSubmit={handleSaveRename} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                autoFocus
                aria-label="Playlist name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="min-w-0 flex-1 h-14 px-5 rounded-2xl glass font-display text-xl font-extrabold text-[var(--text-primary)] focus:outline-none focus:border-[var(--aura-1)]"
              />
              <button type="submit" className="h-12 px-5 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] text-sm font-semibold cursor-pointer">
                Save
              </button>
              <button type="button" onClick={() => setIsEditing(false)} className="h-12 px-4 text-sm text-[var(--text-secondary)] cursor-pointer">
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-start gap-2">
              <h1
                className={`min-w-0 font-display font-extrabold tracking-[-0.03em] leading-[1.05] text-[var(--text-primary)] line-clamp-2 break-words ${nameSize(playlist.name)}`}
              >
                {playlist.name}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setEditName(playlist.name)
                  setIsEditing(true)
                }}
                className="shrink-0 mt-1 w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass)] cursor-pointer transition-colors"
                aria-label="Rename playlist"
                title="Rename playlist"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
          )}
          <p lang="hi" className="mt-1.5 text-sm md:text-base font-semibold text-[var(--color-primary-soft)]">
            प्लेलिस्ट
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {count} {count === 1 ? 'song' : 'songs'}, {formatTotalDuration(totalDuration)}
            {playlist.description && `. ${playlist.description}`}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onPlayAll}
            disabled={empty}
            className="h-14 px-7 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] text-base font-semibold flex items-center gap-2.5 shadow-[0_0_30px_-6px_var(--aura-1)] hover:scale-[1.03] active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play</span>
          </button>
          <button type="button" onClick={onShuffle} disabled={empty} className={`${GLASS_BTN} w-12`} aria-label="Shuffle playlist" title="Shuffle playlist">
            <Shuffle className="w-5 h-5" />
          </button>
          <button type="button" onClick={onAddAllToQueue} disabled={empty} className={`${GLASS_BTN} px-4`} title="Add all to queue">
            <ListPlus className="w-5 h-5" />
            <span className="sr-only sm:not-sr-only">Add all to queue</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className={`${GLASS_BTN} w-12 ml-auto text-[var(--text-secondary)] hover:text-[var(--color-danger)]`}
            aria-label="Delete playlist"
            title="Delete playlist"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  )
}
