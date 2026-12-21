import { useState } from 'react'
import type { SpotifyCollection, SpotifyImportTrack } from '../../services/search/types'
import { Play, ListMusic, ListPlus } from '../ui'
import { SaveCollectionModal } from './SaveCollectionModal'
import { SpotifyImportRow } from './SpotifyImportRow'

interface SpotifyCollectionViewProps {
  collection: SpotifyCollection
  resolvingTrackId: string | null
  notFoundTrackIds: string[]
  resolvedThumbs?: Record<string, string>
  onPlayTrack: (track: SpotifyImportTrack) => void
  onPlayAll: () => void
  onAddAllToQueue: () => void
  onRequestThumbnail?: (track: SpotifyImportTrack, signal: AbortSignal) => void
}

export function SpotifyCollectionView({
  collection,
  resolvingTrackId,
  notFoundTrackIds,
  resolvedThumbs = {},
  onPlayTrack,
  onPlayAll,
  onAddAllToQueue,
  onRequestThumbnail,
}: SpotifyCollectionViewProps) {
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false)
  const isOver100 = Number.isFinite(collection.totalCount) && collection.totalCount > 100

  return (
    <div className="space-y-4 select-none">
      {/* Responsive Collection Header */}
      <div className="p-5 rounded-[28px] glass space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            {collection.coverUrl && (
              <img
                src={collection.coverUrl}
                alt=""
                width={64}
                height={64}
                className="w-16 h-16 rounded-2xl object-cover flex-shrink-0 bg-[var(--bg-base)] border border-[var(--border-subtle)]"
              />
            )}
            <div className="min-w-0 flex-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize bg-[var(--success)]/12 border border-[var(--success)]/30 text-[var(--success)]">
                Spotify {collection.type}
              </span>
              <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)] line-clamp-2 mt-1.5">
                {collection.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {collection.tracks.length} {collection.tracks.length === 1 ? 'song' : 'songs'}
              </p>
              {isOver100 && (
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Showing the first 100 songs</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap w-full sm:w-auto items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={onPlayAll}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--text-inverse)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-md hover:opacity-90 transition-opacity"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play all</span>
            </button>
            <button
              type="button"
              onClick={onAddAllToQueue}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Add all to queue</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(true)}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ListPlus className="w-3.5 h-3.5" />
              <span>Save as playlist</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tracks List */}
      <div className="space-y-1">
        {collection.tracks.map((t: SpotifyImportTrack, idx: number) => (
          <SpotifyImportRow
            key={t.id}
            track={t}
            index={idx}
            isResolving={resolvingTrackId === t.id}
            isNotFound={notFoundTrackIds.includes(t.id)}
            thumb={resolvedThumbs[t.id] || t.thumbnailUrl}
            onPlay={onPlayTrack}
            onVisible={onRequestThumbnail}
          />
        ))}
      </div>

      <SaveCollectionModal
        open={isSaveModalOpen}
        collection={collection}
        resolvedThumbs={resolvedThumbs}
        onClose={() => setIsSaveModalOpen(false)}
      />
    </div>
  )
}
