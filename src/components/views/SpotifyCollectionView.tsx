import { useEffect } from 'react'
import type { SpotifyCollection, SpotifyImportTrack } from '../../services/search/types'
import { Play, ListMusic, Music } from '../ui'

interface SpotifyCollectionViewProps {
  collection: SpotifyCollection
  resolvingTrackId: string | null
  notFoundTrackIds: string[]
  resolvedThumbs?: Record<string, string>
  onPlayTrack: (track: SpotifyImportTrack) => void
  onPlayAll: () => void
  onAddAllToQueue: () => void
  onLoadVisibleThumbnails?: (tracks: SpotifyImportTrack[]) => void
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '--:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function SpotifyCollectionView({
  collection,
  resolvingTrackId,
  notFoundTrackIds,
  resolvedThumbs = {},
  onPlayTrack,
  onPlayAll,
  onAddAllToQueue,
  onLoadVisibleThumbnails,
}: SpotifyCollectionViewProps) {
  const isOver100 = collection.totalCount > 100

  useEffect(() => {
    onLoadVisibleThumbnails?.(collection.tracks)
  }, [collection.tracks, onLoadVisibleThumbnails])

  return (
    <div className="space-y-4 select-none">
      {/* Responsive Collection Header */}
      <div className="p-5 rounded-[28px] glass space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            {collection.coverUrl && (
              <img src={collection.coverUrl} alt="" width={64} height={64} className="w-16 h-16 rounded-2xl object-cover flex-shrink-0 bg-[var(--bg-base)] border border-[var(--border-subtle)]" />
            )}
            <div className="min-w-0 flex-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize bg-[var(--success)]/12 border border-[var(--success)]/30 text-[var(--success)]">
                Spotify {collection.type}
              </span>
              <h2 className="font-display text-xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)] line-clamp-2 mt-1.5">
                {collection.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isOver100 ? `Pehle 100 of ${collection.totalCount} tracks` : `${collection.totalCount} tracks`}
              </p>
            </div>
          </div>

          <div className="flex w-full sm:w-auto items-center gap-2 flex-shrink-0">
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
          </div>
        </div>
      </div>

      {/* Windowed Tracks List */}
      <div className="space-y-1">
        {collection.tracks.map((t: SpotifyImportTrack, idx: number) => {
          const isResolving = resolvingTrackId === t.id
          const isNotFound = notFoundTrackIds.includes(t.id)
          const thumb = resolvedThumbs[t.id] || t.thumbnailUrl

          return (
            <div
              key={t.id}
              onClick={() => !isResolving && onPlayTrack(t)}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '56px' }}
              className={`p-2.5 rounded-xl flex items-center justify-between gap-3 border transition-colors cursor-pointer ${
                isNotFound
                  ? 'bg-[var(--color-danger)]/5 border-[var(--color-danger)]/20 opacity-60'
                  : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border-transparent hover:border-[var(--border-subtle)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-6 text-center text-xs font-mono text-[var(--text-muted)] flex-shrink-0">
                  {isResolving ? (
                    <div className="w-3.5 h-3.5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mx-auto" />
                  ) : (
                    idx + 1
                  )}
                </span>
                {thumb ? (
                  <img
                    src={thumb}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    className="w-10 h-10 rounded-lg object-cover flex-shrink-0 bg-[var(--bg-base)]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center flex-shrink-0 text-[var(--text-muted)]">
                    <Music className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {t.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {t.artist}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-shrink-0">
                {isNotFound && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-danger)]/15 text-[var(--color-danger)] border border-[var(--color-danger)]/30">
                    Not found
                  </span>
                )}
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {formatDuration(t.duration)}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
