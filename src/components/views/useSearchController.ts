import { useState, useEffect, useRef } from 'react'
import { parseHash, navigateTo } from '../../utils/hashRouter'
import {
  executeSearch,
  getSearchHistory,
  addSearchHistory,
  clearSearchHistory,
  fetchSearchSuggestions,
  type SearchResult,
  type SpotifyCollection,
} from '../../services/search'

export function useSearchController() {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[]>([])
  const [provider, setProvider] = useState<string>('')
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null)
  const [spotifyCollection, setSpotifyCollection] = useState<SpotifyCollection | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])

  const suggestionsAbortRef = useRef<AbortController | null>(null)
  const lastSubmittedQueryRef = useRef<string | null>(null)
  const searchAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setHistory(getSearchHistory())
    const onHashChange = () => {
      if (typeof window === 'undefined') return
      const route = parseHash(window.location.hash)
      if (route.tab === 'search' && route.query) {
        setQuery(route.query)
        if (lastSubmittedQueryRef.current !== route.query) {
          void handleSearch(route.query)
        }
      }
    }
    onHashChange()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length === 0) {
      lastSubmittedQueryRef.current = null
      setSuggestions([])
      return
    }
    if (trimmed.length < 2 || trimmed.toLowerCase() === lastSubmittedQueryRef.current?.toLowerCase()) {
      setSuggestions([])
      return
    }
    suggestionsAbortRef.current?.abort()
    const ctrl = new AbortController()
    suggestionsAbortRef.current = ctrl
    const timer = setTimeout(async () => {
      try {
        const items = await fetchSearchSuggestions(trimmed, ctrl.signal, 6)
        if (!ctrl.signal.aborted && trimmed.toLowerCase() !== lastSubmittedQueryRef.current?.toLowerCase()) {
          setSuggestions(items)
        }
      } catch {
        /* ignored */
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [query])

  const handleSearch = async (targetQuery?: string) => {
    const q = (targetQuery ?? query).trim()
    if (!q) return
    lastSubmittedQueryRef.current = q
    suggestionsAbortRef.current?.abort()
    setSuggestions([])

    searchAbortRef.current?.abort()
    const searchCtrl = new AbortController()
    searchAbortRef.current = searchCtrl

    setIsLoading(true)
    setError(null)
    setCorrectedQuery(null)
    setSpotifyCollection(null)
    setSubmittedQuery(q)
    if (targetQuery !== undefined) setQuery(targetQuery)
    const currentRoute = parseHash(window.location.hash)
    if (currentRoute.tab !== 'search' || currentRoute.query !== q) {
      navigateTo('search', { query: q })
    }
    try {
      const res = await executeSearch(q)
      if (searchCtrl.signal.aborted) return

      if (res.spotifyCollection) {
        setSpotifyCollection(res.spotifyCollection)
        setResults([])
        setProvider(res.provider)
      } else if (res.results.length === 0 && res.provider === 'none' && res.failedProviders && res.failedProviders.length > 0) {
        setError('Failed to fetch from instances. Please check connection and retry.')
        setResults([])
      } else {
        setResults(res.results)
        setProvider(res.provider)
        if (res.correctedQuery && res.results.length > 0) setCorrectedQuery(res.correctedQuery)
        if (res.results.length > 0) setHistory(addSearchHistory(q))
      }
    } catch (err: unknown) {
      if (searchCtrl.signal.aborted) return
      if (err instanceof Error) {
        if (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted')) {
          return // Silent discard for superseded aborted requests
        }
        setError(err.message)
      } else {
        setError(String(err))
      }
      setResults([])
    } finally {
      if (!searchCtrl.signal.aborted) {
        setIsLoading(false)
      }
    }
  }

  const handleClearHistory = () => {
    clearSearchHistory()
    setHistory([])
  }

  return {
    query,
    setQuery,
    submittedQuery,
    isLoading,
    error,
    results,
    provider,
    correctedQuery,
    spotifyCollection,
    history,
    suggestions,
    handleSearch,
    handleClearHistory,
  }
}
