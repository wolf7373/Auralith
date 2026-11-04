import { useState, useEffect, useRef } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { parseHash, navigateTo } from '../../utils/hashRouter'
import {
  executeSearch,
  getSearchHistory,
  addSearchHistory,
  clearSearchHistory,
  fetchSearchSuggestions,
  type SearchResult,
} from '../../services/search'
import { SearchHistoryChips } from './SearchHistoryChips'
import { SearchResultsList } from './SearchResultsList'
import { SearchSkeleton } from './SearchSkeleton'
import { SearchErrorBanner } from './SearchErrorBanner'
import { SearchInputBar } from './SearchInputBar'

export function SearchView() {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[]>([])
  const [provider, setProvider] = useState<string>('')
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])

  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const { playTrack, currentTrack } = usePlayerStore()
  const { addToQueue, playNext, setQueue } = useQueueStore()
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setHistory(getSearchHistory())
    const onHashChange = () => {
      if (typeof window === 'undefined') return
      const route = parseHash(window.location.hash)
      if (route.tab === 'search' && route.query) {
        setQuery(route.query)
        void handleSearch(route.query)
      }
    }
    onHashChange()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) return setSuggestions([])
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const timer = setTimeout(async () => {
      try {
        const items = await fetchSearchSuggestions(trimmed, ctrl.signal, 6)
        if (!ctrl.signal.aborted) setSuggestions(items)
      } catch { /* ignored */ }
    }, 250)
    return () => (clearTimeout(timer), ctrl.abort())
  }, [query])

  const handleSearch = async (targetQuery?: string) => {
    const q = (targetQuery ?? query).trim()
    if (!q) return
    setSuggestions([])
    setIsLoading(true)
    setError(null)
    setCorrectedQuery(null)
    setSubmittedQuery(q)
    if (targetQuery !== undefined) setQuery(targetQuery)
    navigateTo('search', { query: q })
    try {
      const res = await executeSearch(q)
      setResults(res.results)
      setProvider(res.provider)
      if (res.correctedQuery) setCorrectedQuery(res.correctedQuery)
      if (res.results.length > 0) setHistory(addSearchHistory(q))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setResults([])
    } finally {
      setIsLoading(false)
    }
  }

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
          onClearHistory={() => (clearSearchHistory(), setHistory([]))}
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
