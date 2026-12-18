import { useState, useEffect, useRef } from 'react'
import { SearchInput, Search } from '../ui'
import { SearchSuggestionsDropdown } from './SearchSuggestionsDropdown'
import { pulse } from '../../motion/stageMotion'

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

  // Keep input focused when arriving from Home with a prefilled query so typing continues seamlessly.
  useEffect(() => {
    if (!query) return
    const input = containerRef.current?.querySelector('input')
    if (input && document.activeElement !== input) {
      input.focus()
      const len = input.value.length
      input.setSelectionRange(len, len)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
    // Each key pulls the stage's light specks toward the search field, then they drift back.
    if (val) pulse(0.8)
  }

  const triggerSearch = (target?: string) => {
    isTypingRef.current = false
    setIsOpen(false)
    onSearch(target)
  }

  return (
    <div ref={containerRef} className="relative space-y-2.5" onKeyDown={handleKeyDown}>
      <SearchInput
        value={query}
        onChange={handleChange}
        size="lg"
        placeholder="Search tracks, artists, or paste a link"
        trailing={
          <button
            type="button"
            onClick={() => triggerSearch(query)}
            disabled={isLoading || !query.trim()}
            aria-label="Search"
            title="Search"
            className="w-12 h-12 md:w-14 md:h-14 flex-shrink-0 rounded-[18px] md:rounded-[22px] bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_26px_-6px_var(--aura-1)] hover:brightness-110 disabled:opacity-30 disabled:shadow-none flex items-center justify-center cursor-pointer transition"
          >
            <Search className="w-5 h-5 md:w-6 md:h-6" />
          </button>
        }
      />

      <SearchSuggestionsDropdown
        suggestions={suggestions}
        isOpen={isOpen}
        selectedIndex={selectedIndex}
        onSelect={(item) => triggerSearch(item)}
      />
    </div>
  )
}
