import type { Track as TrackType } from '../../types'
import type { SearchResult } from '../../services/search'
import { usePlayerStore } from '../../stores/playerStore'
import { Track } from './Track'
import { SectionHeader } from './SectionHeader'
import { VirtualRows } from './VirtualRows'
import { SearchPlaylistActions } from './SearchPlaylistActions'
import type { PlaylistImportMeta } from './useSearchController'

interface SearchResultsListProps {
  results: SearchResult[]
  currentTrackId?: string
  provider?: string
  playlistImportMeta?: PlaylistImportMeta | null
  hasMore?: boolean
  isLoadingMore?: boolean
  loadMoreError?: string | null
  onLoadMore?: () => void
  onPlayIndex: (index: number) => void
  onAddToQueue: (track: TrackType) => void
  onPlayNext: (track: TrackType) => void
}

export function SearchResultsList({
  results,
  currentTrackId,
  provider,
  playlistImportMeta,
  hasMore,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
  onPlayIndex,
  onAddToQueue,
  onPlayNext,
}: SearchResultsListProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)

  if (results.length === 0) return null

  const subtitle = playlistImportMeta
    ? playlistImportMeta.isLoadingMore
      ? 'Loading more songs...'
      : playlistImportMeta.over500
        ? 'Showing the first 500 songs'
        : undefined
    : provider && provider !== 'none'
      ? 'Online results'
      : undefined

  return (
    <section aria-label="Song results" className="space-y-3">
      <SectionHeader
        title="Songs"
        hindi="गाने"
        chip={`${results.length} ${results.length === 1 ? 'song' : 'songs'}`}
        subtitle={subtitle}
      />
      {playlistImportMeta && (
        <SearchPlaylistActions results={results} meta={playlistImportMeta} onPlayAll={() => onPlayIndex(0)} />
      )}

      <VirtualRows
        items={results}
        keyOf={(track, i) => `${track.id}-${i}`}
        followIndex={currentTrackId ? results.findIndex((t) => t.id === currentTrackId) : -1}
        renderRow={(track, i) => {
          const isActive = currentTrackId === track.id
          const resolvedTrack =
            isActive && currentTrack?.id === track.id && currentTrack.duration > 0
              ? { ...track, duration: currentTrack.duration }
              : track
          return (
            <Track
              track={resolvedTrack}
              index={i}
              isActive={isActive}
              isPlaying={isActive && isPlaying}
              onPlay={() => onPlayIndex(i)}
              onAddToQueue={onAddToQueue}
              onPlayNext={onPlayNext}
            />
          )
        }}
      />

      {loadMoreError && (
        <div className="pt-2 text-center text-sm text-[var(--error)] flex items-center justify-center gap-2">
          <span>{loadMoreError}</span>
          {onLoadMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="underline font-semibold cursor-pointer hover:opacity-80"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {hasMore && onLoadMore && (
        <div className="pt-2 pb-4 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="min-h-[44px] px-5 rounded-full text-sm font-semibold glass text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {isLoadingMore ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
                Loading tracks...
              </>
            ) : (
              'Load more tracks (+20)'
            )}
          </button>
        </div>
      )}

      {!hasMore && !playlistImportMeta && results.length > 0 && (
        <div className="pt-2 pb-4 text-center text-xs text-[var(--text-muted)]">
          {results.length >= 100 ? 'Maximum 100 tracks reached' : 'No more results'}
        </div>
      )}
    </section>
  )
}
