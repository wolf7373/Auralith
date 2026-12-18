import { useRef, type ReactNode } from 'react'
import { Search, X } from './Icons'

export interface SearchInputProps {
  value: string
  placeholder?: string
  onChange: (val: string) => void
  onPressEnter?: () => void
  allowClear?: boolean
  /** 'lg': the big Stitch search box (Search page). */
  size?: 'md' | 'lg'
  /** Shown after the clear button, inside the box (e.g. the Search button). */
  trailing?: ReactNode
}

export function SearchInput({
  value,
  placeholder = 'Search tracks, artists, albums...',
  onChange,
  onPressEnter,
  allowClear = true,
  size = 'md',
  trailing,
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const lg = size === 'lg'

  return (
    <div
      className={`flex items-center gap-2 transition-colors ${
        lg
          ? 'h-16 md:h-[4.5rem] pl-5 md:pl-6 pr-2 md:pr-2.5 rounded-[24px] md:rounded-[28px] bg-[var(--bg-glass-strong)] backdrop-blur-xl border border-[var(--border-subtle)] shadow-[0_30px_70px_-40px_var(--aura-1)] transition-[border-color,box-shadow] duration-300 focus-within:border-[var(--aura-1)] focus-within:shadow-[0_0_0_1px_var(--aura-1),0_30px_80px_-30px_var(--aura-1)]'
          : 'px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] focus-within:border-[var(--accent-primary)]'
      }`}
    >
      <Search className={`${lg ? 'w-6 h-6 text-[var(--text-secondary)]' : 'w-4 h-4 text-[var(--text-muted)]'} flex-shrink-0`} />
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
        enterKeyHint={lg ? 'search' : undefined}
        className={`flex-1 min-w-0 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none ${
          lg ? 'text-lg md:text-xl font-medium tracking-[-0.01em]' : 'py-2 text-sm'
        }`}
      />
      {allowClear && value && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className={`${lg ? 'w-10 h-10' : 'w-6 h-6'} flex-shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-highest)] cursor-pointer transition-colors`}
        >
          <X className={lg ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        </button>
      )}
      {trailing}
    </div>
  )
}
