import { useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { useQueueStore } from '../../stores/queueStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { SearchHistoryChips } from './SearchHistoryChips'
import { SearchResultsList } from './SearchResultsList'
import { SearchSkeleton } from './SearchSkeleton'
import { SearchErrorBanner } from './SearchErrorBanner'
import { SearchInputBar } from './SearchInputBar'
import { SpotifyCollectionView } from './SpotifyCollectionView'
import { SearchFilterChips, type SearchFilter } from './SearchFilterChips'
import { SearchLocalResults } from './SearchLocalResults'
import { useSearchController } from './useSearchController'
import { useSpotifyImport } from './useSpotifyImport'

export function SearchView() {
  const [filter, setFilter] = useState<SearchFilter>('all')
  const {
    query,
    setQuery,
    submittedQuery,
    isLoading,
    isLoadingMore,
    loadMoreError,
    hasMore,
    error,
    results,
    provider,
    correctedQuery,
    spotifyCollection,
    playlistImportMeta,
    history,
    suggestions,
    handleSearch,
    handleLoadMore,
    handleClearHistory,
    handleRemoveHistory,
  } = useSearchController(filter)

  const {
    resolvingTrackId,
    notFoundTrackIds,
    resolvedThumbs,
    handlePlaySpotifyTrack,
    handlePlayAll,
    handleAddAllToQueue,
    requestRowThumbnail,
  } = useSpotifyImport()

  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const { playTrack, currentTrack } = usePlayerStore()
  const { addToQueue, playNext, setQueue } = useQueueStore()
  const localCount = useLibraryStore((s) => s.localTracks.length)

  return (
    <div className="pt-6 md:pt-10 pb-12 px-4 md:px-8 max-w-4xl mx-auto space-y-7 select-none">
      <div className="space-y-5">
        <header><h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.02] text-[2.5rem] md:text-[3.5rem] text-[var(--text-primary)]">Search</h1></header>
        <SearchInputBar query={query} isLoading={isLoading} suggestions={suggestions} onChangeQuery={setQuery} onSearch={handleSearch} />
        {localCount > 0 && !spotifyCollection && (
          <SearchFilterChips value={filter} onChange={setFilter} localCount={localCount} />
        )}
      </div>

      {filter === 'local' ? (
        <SearchLocalResults query={query} />
      ) : (
        <>
          {correctedQuery && results.length > 0 && !error && (
            <div className="text-sm text-[var(--text-secondary)] px-1 flex items-center gap-1.5">
              <span>Showing results for</span>
              <span className="font-semibold text-[var(--color-primary)]">{correctedQuery}</span>
            </div>
          )}

          {history.length > 0 && results.length === 0 && !spotifyCollection && !isLoading && (
            <SearchHistoryChips
              history={history}
              onSelectQuery={handleSearch}
              onRemoveQuery={handleRemoveHistory}
              onClearHistory={handleClearHistory}
            />
          )}

          {history.length === 0 && !query.trim() && submittedQuery === null && results.length === 0 && !spotifyCollection && !isLoading && !error && (
            <p className="text-xs text-[var(--text-muted)] px-1">Search a song, artist, or paste a link</p>
          )}

          {filter === 'all' && <SearchLocalResults query={query} limit={3} onSeeAll={() => setFilter('local')} />}

          {isLoading && (
            <>
              {(submittedQuery?.includes('spotify.com') || submittedQuery?.includes('list=')) && (
                <p className="text-xs font-medium text-[var(--color-primary-soft)] px-1 animate-pulse">Importing playlist…</p>
              )}
              <SearchSkeleton />
            </>
          )}
          <SearchErrorBanner error={error} onRetry={() => handleSearch()} />

          {!isLoading && !error && submittedQuery !== null && results.length === 0 && !spotifyCollection && (
            <p className="p-6 rounded-[24px] glass text-center text-sm text-[var(--text-secondary)]">
              No songs found for &quot;{submittedQuery}&quot;. Try another spelling or paste a YouTube link.
            </p>
          )}

          {!isLoading && spotifyCollection && (
            <SpotifyCollectionView
              collection={spotifyCollection}
              resolvingTrackId={resolvingTrackId}
              notFoundTrackIds={notFoundTrackIds}
              resolvedThumbs={resolvedThumbs}
              onPlayTrack={(t) => void handlePlaySpotifyTrack(t, spotifyCollection.tracks)}
              onPlayAll={() => void handlePlayAll(spotifyCollection)}
              onAddAllToQueue={() => void handleAddAllToQueue(spotifyCollection)}
              onRequestThumbnail={requestRowThumbnail}
            />
          )}

          {!isLoading && results.length > 0 && (
            <SearchResultsList
              results={results}
              currentTrackId={currentTrack?.id}
              provider={provider}
              playlistImportMeta={playlistImportMeta}
              hasMore={hasMore}
              isLoadingMore={isLoadingMore}
              loadMoreError={loadMoreError}
              onLoadMore={() => void handleLoadMore()}
              onPlayIndex={(idx) => {
                const tr = results[idx]
                if (tr) {
                  void playTrack(tr)
                  if (queueRemaining) setQueue(results, idx)
                }
              }}
              onAddToQueue={addToQueue}
              onPlayNext={playNext}
            />
          )}
        </>
      )}
    </div>
  )
}
