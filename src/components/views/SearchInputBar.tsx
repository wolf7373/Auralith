import { useState, useEffect, useRef } from 'react'
import { SearchInput, Search } from '../ui'
import { SearchSuggestionsDropdown } from './SearchSuggestionsDropdown'

interface SearchInputBarProps {
  query: string
  isLoading: boolean
  suggestions: string[]
  onChangeQuery: (val: string) => void
  onSearch: (targetQuery?: string) => void
}

export function SearchInputBar({
  query,
  isLoading,
  suggestions,
  onChangeQuery,
  onSearch,
}: SearchInputBarProps) {
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [isOpen, setIsOpen] = useState(false)
  const isTypingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isTypingRef.current && suggestions.length > 0) {
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }
    setSelectedIndex(-1)
  }, [suggestions])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        isTypingRef.current = false
        setIsOpen(false)
      }
    }
    const handleScroll = () => {
      isTypingRef.current = false
      setIsOpen(false)
    }
    const handleHash = () => {
      isTypingRef.current = false
      setIsOpen(false)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('touchstart', handleOutsideClick, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('hashchange', handleHash)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('touchstart', handleOutsideClick)
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('hashchange', handleHash)
    }
  }, [])

  // The one Enter path for the search box. Keys from the Search button (its click searches) and an Enter that
  // ends IME composition are not searches.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Enter') {
        isTypingRef.current = false
        setIsOpen(false)
        onSearch(query)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((p) => (p < suggestions.length - 1 ? p + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((p) => (p > 0 ? p - 1 : suggestions.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      isTypingRef.current = false
      setIsOpen(false)
      onSearch(selectedIndex >= 0 ? suggestions[selectedIndex] : query)
    } else if (e.key === 'Escape') {
      isTypingRef.current = false
      setIsOpen(false)
    }
  }

  const handleChange = (val: string) => {
    isTypingRef.current = true
    onChangeQuery(val)
  }

  const triggerSearch = (target?: string) => {
    isTypingRef.current = false
    setIsOpen(false)
    onSearch(target)
  }

  return (
    <div ref={containerRef} className="relative space-y-2.5" onKeyDown={handleKeyDown}>
      <div className="flex gap-2">
        <div className="flex-1">
          <SearchInput
            value={query}
            onChange={handleChange}
            placeholder="Search tracks, artists, or paste YouTube/Spotify link..."
          />
        </div>
        <button
          type="button"
          onClick={() => triggerSearch(query)}
          disabled={isLoading || !query.trim()}
          className="px-5 rounded-lg bg-[var(--color-primary)] hover:opacity-90 disabled:opacity-40 text-[var(--text-primary)] text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[40px] transition-opacity"
        >
          <Search className="w-4 h-4" />
          <span>Search</span>
        </button>
      </div>

      <SearchSuggestionsDropdown
        suggestions={suggestions}
        isOpen={isOpen}
        selectedIndex={selectedIndex}
        onSelect={(item) => triggerSearch(item)}
      />
    </div>
  )
}
