import { ChevronRight } from '../ui'

/** Last card of a shelf: goes to the full list in Library. */
export function HomeShelfSeeAll({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="snap-start shrink-0 w-28 md:w-36 aspect-square rounded-[22px] glass flex flex-col items-center justify-center gap-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer transition-colors"
    >
      <span className="w-10 h-10 rounded-full bg-[var(--bg-glass-strong)] border border-[var(--border-subtle)] flex items-center justify-center">
        <ChevronRight className="w-5 h-5" />
      </span>
      {label}
    </button>
  )
}
