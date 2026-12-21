import { useState } from 'react'
import type { SearchResult } from '../../services/search'
import { useQueueStore } from '../../stores/queueStore'
import { Play, ListMusic, ListPlus, toast } from '../ui'
import { SaveCollectionModal } from './SaveCollectionModal'
import type { PlaylistImportMeta } from './useSearchController'

interface SearchPlaylistActionsProps {
  results: SearchResult[]
  meta: PlaylistImportMeta
  onPlayAll: () => void
}

export function SearchPlaylistActions({ results, meta, onPlayAll }: SearchPlaylistActionsProps) {
  const [isSaveOpen, setIsSaveOpen] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={meta.isLoadingMore}
        onClick={onPlayAll}
        className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--text-inverse)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>{meta.isLoadingMore ? 'Loading...' : 'Play all'}</span>
      </button>
      <button
        type="button"
        disabled={meta.isLoadingMore}
        onClick={() => {
          const q = useQueueStore.getState()
          results.forEach((t) => q.addToQueue(t))
          toast.info(`Added ${results.length} songs to queue`)
        }}
        className="px-3.5 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ListMusic className="w-3.5 h-3.5" />
        <span>Add all to queue</span>
      </button>
      <button
        type="button"
        disabled={meta.isLoadingMore}
        onClick={() => setIsSaveOpen(true)}
        className="px-3.5 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ListPlus className="w-3.5 h-3.5" />
        <span>Save as playlist</span>
      </button>
      <SaveCollectionModal open={isSaveOpen} defaultName="Imported Playlist" tracks={results} onClose={() => setIsSaveOpen(false)} />
    </div>
  )
}
