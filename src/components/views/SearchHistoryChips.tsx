import { useRef } from 'react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion'
import { Clock, X } from '../ui'
import { SectionHeader } from './SectionHeader'

interface SearchHistoryChipsProps {
  history: string[]
  onSelectQuery: (query: string) => void
  onRemoveQuery: (query: string) => void
  onClearHistory: () => void
}

/** "Recent searches" as glass pills: tap one to search again, x drops one (it shrinks away), "Clear history" drops all. */
export function SearchHistoryChips({ history, onSelectQuery, onRemoveQuery, onClearHistory }: SearchHistoryChipsProps) {
  const reduce = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  if (history.length === 0) return null

  // The removed pill turns inert, so focus would drop to the page: hand it to the next pill (or the one before).
  const remove = (query: string) => {
    const i = history.indexOf(query)
    const next = history[i + 1] ?? history[i - 1]
    const hadFocus = !!sectionRef.current?.contains(document.activeElement)
    onRemoveQuery(query)
    if (!hadFocus || next === undefined) return
    requestAnimationFrame(() => {
      const buttons = sectionRef.current?.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove "]') ?? []
      Array.from(buttons).find((b) => b.getAttribute('aria-label') === `Remove "${next}"`)?.focus()
    })
  }

  return (
    <section ref={sectionRef} aria-label="Recent searches" className="space-y-3">
      <SectionHeader title="Recent searches" hindi="हाल की खोजें" action={{ label: 'Clear history', onClick: onClearHistory }} />
      <div className="flex flex-wrap gap-2">
        <AnimatePresence initial={false}>
          {history.map((query) => (
            <HistoryPill key={query} query={query} reduce={!!reduce} onSelect={onSelectQuery} onRemove={remove} />
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}

interface HistoryPillProps {
  query: string
  reduce: boolean
  onSelect: (query: string) => void
  onRemove: (query: string) => void
}

/** One pill. While it shrinks away it is hidden from screen readers and can't be tapped. */
function HistoryPill({ query, reduce, onSelect, onRemove }: HistoryPillProps) {
  const present = useIsPresent()
  return (
    <motion.div
      layout={!reduce}
      exit={reduce ? undefined : { opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
      aria-hidden={!present || undefined}
      inert={!present || undefined}
      className="flex items-center max-w-full rounded-full glass hover:border-[var(--border-hover)] transition-colors"
    >
      <button
        type="button"
        onClick={() => onSelect(query)}
        title={query}
        className="min-h-[40px] pl-3.5 pr-1 flex items-center gap-2 min-w-0 text-sm font-medium text-[var(--text-primary)] cursor-pointer"
      >
        <Clock className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
        <span className="truncate max-w-[200px]">{query}</span>
      </button>
      <button
        type="button"
        onClick={() => onRemove(query)}
        aria-label={`Remove "${query}"`}
        className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--error)] cursor-pointer transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  )
}
