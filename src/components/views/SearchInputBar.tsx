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
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setIsOpen(suggestions.length > 0)
    setSelectedIndex(-1)
  }, [suggestions])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleScroll = () => {
      setIsOpen(false)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('touchstart', handleOutsideClick, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('touchstart', handleOutsideClick)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Enter') {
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
      setIsOpen(false)
      onSearch(selectedIndex >= 0 ? suggestions[selectedIndex] : query)
    } else if (e.key === 'Escape') {
      setIsOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative space-y-2.5" onKeyDown={handleKeyDown}>
      <div className="flex gap-2">
        <div className="flex-1">
          <SearchInput
            value={query}
            onChange={onChangeQuery}
            onPressEnter={() => {
              setIsOpen(false)
              if (selectedIndex < 0) onSearch(query)
            }}
            placeholder="Search tracks, artists, or paste YouTube/Spotify link..."
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setIsOpen(false)
            onSearch(query)
          }}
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
        onSelect={(item) => {
          setIsOpen(false)
          onSearch(item)
        }}
      />
    </div>
  )
}
