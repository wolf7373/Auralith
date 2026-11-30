import { useRef } from 'react'
import { Search, X } from './Icons'

export interface SearchInputProps {
  value: string
  placeholder?: string
  onChange: (val: string) => void
  onPressEnter?: () => void
  allowClear?: boolean
}

export function SearchInput({
  value,
  placeholder = 'Search tracks, artists, albums...',
  onChange,
  onPressEnter,
  allowClear = true,
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex items-center gap-2 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] focus-within:border-[var(--accent-primary)] transition-colors">
      <Search className="w-4 h-4 flex-shrink-0 text-[var(--text-muted)]" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Enter while an IME is composing picks the composed text, it is not a search.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) onPressEnter?.()
        }}
        className="flex-1 min-w-0 py-2 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
      />
      {allowClear && value && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className="w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/10 cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}
