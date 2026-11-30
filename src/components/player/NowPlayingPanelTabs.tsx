import type { ReactNode } from 'react'

export type NowPlayingPanel = 'lyrics' | 'queue'

const TABS: { id: NowPlayingPanel; label: string; hindi: string }[] = [
  { id: 'lyrics', label: 'Lyrics', hindi: 'बोल' },
  { id: 'queue', label: 'Up next', hindi: 'आगे' },
]

interface NowPlayingPanelTabsProps {
  active: NowPlayingPanel | null
  onSelect: (panel: NowPlayingPanel) => void
  /** Optional button on the right (e.g. lyrics focus view). */
  trailing?: ReactNode
}

/** Stitch "Lyrics (बोल) | Up next (आगे)" tabs. The Hindi word is decoration: the button name stays "Lyrics" / "Up next". */
export function NowPlayingPanelTabs({ active, onSelect, trailing }: NowPlayingPanelTabsProps) {
  return (
    <div className="flex items-center gap-2">
      {TABS.map((tab) => {
        const isActive = active === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            aria-pressed={isActive}
            className={`h-10 px-4 rounded-full text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              isActive
                ? 'bg-[var(--bg-highest)] text-[var(--color-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
            <span aria-hidden lang="hi" className="text-xs font-medium opacity-70">
              {tab.hindi}
            </span>
          </button>
        )
      })}
      {trailing && <div className="ml-auto">{trailing}</div>}
    </div>
  )
}
