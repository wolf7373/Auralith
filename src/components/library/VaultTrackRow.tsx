import { memo } from 'react'
import { FileAudio, Play, Trash2 } from '../ui'
import type { Track } from '../../types'
import type { VaultAudioMetadata } from '../../services/vault/vaultDb'

interface VaultTrackRowProps {
  meta: VaultAudioMetadata
  track: Track
  index: number
  onPlay: () => void
  onAddToQueue: () => void
  onAddToPlaylist: () => void
  onDelete: () => void
}

export const VaultTrackRow = memo(function VaultTrackRow({
  meta,
  index,
  onPlay,
  onAddToQueue,
  onAddToPlaylist,
  onDelete,
}: VaultTrackRowProps) {
  return (
    <div
      onClick={onPlay}
      className="group flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer select-none text-xs"
    >
      <span className="w-5 text-center text-xs tabular-nums text-[var(--text-secondary)]">
        {index + 1}
      </span>
      <div className="w-9 h-9 rounded-lg bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-center text-[var(--color-primary)]">
        <FileAudio className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0 pr-2">
        <p className="font-medium text-[var(--text-primary)] truncate">{meta.title}</p>
        <p className="text-[11px] text-[var(--text-secondary)] truncate">{meta.artist}</p>
      </div>
      <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onAddToQueue()
          }}
          className="px-2 py-1 rounded text-[11px] text-[var(--text-secondary)] hover:text-white hover:bg-white/10"
        >
          + Queue
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onAddToPlaylist()
          }}
          className="px-2 py-1 rounded text-[11px] text-[var(--text-secondary)] hover:text-white hover:bg-white/10"
        >
          + Playlist
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="p-1.5 rounded text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-400/10"
          title="Delete from vault"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
        >
          <Play className="w-3 h-3 fill-current ml-0.5" />
        </button>
      </div>
    </div>
  )
})

