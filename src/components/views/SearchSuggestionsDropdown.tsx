import { Search } from '../ui'

interface SearchSuggestionsDropdownProps {
  suggestions: string[]
  isOpen: boolean
  selectedIndex: number
  onSelect: (item: string) => void
}

export function SearchSuggestionsDropdown({
  suggestions,
  isOpen,
  selectedIndex,
  onSelect,
}: SearchSuggestionsDropdownProps) {
  if (!isOpen || suggestions.length === 0) return null

  return (
    <div
      role="listbox"
      aria-label="Search suggestions"
      className="absolute top-full left-0 right-0 mt-2 py-2 bg-[var(--bg-glass-strong)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-[22px] shadow-[var(--shadow-card)] z-[var(--z-popover,50)] max-h-60 overflow-y-auto"
    >
      {suggestions.map((item, idx) => {
        const isSelected = idx === selectedIndex
        return (
          <div
            key={item}
            role="option"
            aria-selected={isSelected}
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault()
              onSelect(item)
            }}
            className={`px-4 min-h-[44px] text-sm flex items-center gap-3 cursor-pointer transition-colors ${
              isSelected
                ? 'bg-[var(--bg-highest)] text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-highest)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Search className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
            <span className="truncate">{item}</span>
          </div>
        )
      })}
    </div>
  )
}

