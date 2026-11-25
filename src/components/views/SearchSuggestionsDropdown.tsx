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
      className="absolute top-full left-0 right-0 mt-1.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl shadow-2xl z-[var(--z-popover,50)] max-h-60 overflow-y-auto"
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
            className={`px-3.5 py-2 text-xs flex items-center gap-2.5 cursor-pointer transition-colors ${
              isSelected
                ? 'bg-white/10 text-[var(--text-primary)] font-medium'
                : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />
            <span className="truncate">{item}</span>
          </div>
        )
      })}
    </div>
  )
}

