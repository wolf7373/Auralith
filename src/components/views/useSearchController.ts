import { useState, useEffect, useRef } from 'react'
import { parseHash, navigateTo } from '../../utils/hashRouter'
import {
  executeSearch,
  getSearchHistory,
  addSearchHistory,
  clearSearchHistory,
  fetchSearchSuggestions,
  type SearchResult,
} from '../../services/search'

export function useSearchController() {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[]>([])
  const [provider, setProvider] = useState<string>('')
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])

  const abortRef = useRef<AbortController | null>(null)
  const lastSubmittedQueryRef = useRef<string | null>(null)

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
    if (trimmed.length === 0) {
      lastSubmittedQueryRef.current = null
      setSuggestions([])
      return
    }
    if (trimmed.length < 2 || trimmed.toLowerCase() === lastSubmittedQueryRef.current?.toLowerCase()) {
      setSuggestions([])
      return
    }
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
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
    abortRef.current?.abort()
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
    history,
    suggestions,
    handleSearch,
    handleClearHistory,
  }
}

