import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { SearchHistoryChips } from './SearchHistoryChips'
import { SearchResultsList } from './SearchResultsList'
import { SearchSkeleton } from './SearchSkeleton'
import { SearchErrorBanner } from './SearchErrorBanner'
import { SearchInputBar } from './SearchInputBar'
import { useSearchController } from './useSearchController'

export function SearchView() {
  const {
    query,
    setQuery,
    submittedQuery,
    isLoading,
    error,
    results,
    provider,
    correctedQuery,
    history,
    suggestions,
    handleSearch,
    handleClearHistory,
  } = useSearchController()

  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const { playTrack, currentTrack } = usePlayerStore()
  const { addToQueue, playNext, setQueue } = useQueueStore()

  return (
    <div className="pt-8 pb-12 px-6 max-w-4xl mx-auto space-y-6 select-none">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-primary)]">Search &amp; Discovery</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">Search YouTube tracks or paste links directly</p>
      </div>

      <SearchInputBar
        query={query}
        isLoading={isLoading}
        suggestions={suggestions}
        onChangeQuery={setQuery}
        onSearch={handleSearch}
      />

      {correctedQuery && (
        <div className="text-xs text-[var(--text-secondary)] px-1 flex items-center gap-1.5 italic">
          <span>Showing results for</span>
          <span className="font-semibold text-[var(--color-primary)]">{correctedQuery}</span>
        </div>
      )}

      {history.length > 0 && results.length === 0 && !isLoading && (
        <SearchHistoryChips
          history={history}
          onSelectQuery={handleSearch}
          onClearHistory={handleClearHistory}
        />
      )}

      {isLoading && <SearchSkeleton />}
      <SearchErrorBanner error={error} onRetry={() => handleSearch()} />

      {!isLoading && !error && submittedQuery !== null && results.length === 0 && (
        <div className="p-8 text-center text-xs text-[var(--text-muted)] rounded-2xl border border-dashed border-[var(--border-subtle)]">
          No music tracks found for &quot;{submittedQuery}&quot;. Try a different query or link.
        </div>
      )}

      {!isLoading && results.length > 0 && (
        <SearchResultsList
          results={results}
          currentTrackId={currentTrack?.id}
          provider={provider}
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
    </div>
  )
}
