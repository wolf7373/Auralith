import { useState, lazy, Suspense } from 'react'

const LyricsView = lazy(() => import('../player/LyricsView').then((m) => ({ default: m.LyricsView })))
const Queue = lazy(() => import('../player/Queue').then((m) => ({ default: m.Queue })))

interface NowPlayingRightColumnProps {
  activeTab?: 'lyrics' | 'queue'
  onTabChange?: (tab: 'lyrics' | 'queue') => void
  onToggleFocus?: () => void
  isFocusMode?: boolean
}

export function NowPlayingRightColumn({
  activeTab: controlledTab,
  onTabChange,
  onToggleFocus,
  isFocusMode = false,
}: NowPlayingRightColumnProps) {
  const [internalTab, setInternalTab] = useState<'lyrics' | 'queue'>('lyrics')
  const currentTab = controlledTab ?? internalTab

  const handleTabSelect = (tab: 'lyrics' | 'queue') => {
    setInternalTab(tab)
    onTabChange?.(tab)
  }

  return (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl overflow-hidden min-h-0 shadow-xl">
      <div className="flex items-center border-b border-[var(--border-subtle)] p-2 gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => handleTabSelect('lyrics')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center ${
            currentTab === 'lyrics'
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Lyrics
        </button>
        <button
          type="button"
          onClick={() => handleTabSelect('queue')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center ${
            currentTab === 'queue'
              ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Up next
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <Suspense
          fallback={
            <div className="p-8 text-center text-xs text-[var(--text-muted)] animate-pulse">
              Loading...
            </div>
          }
        >
          {currentTab === 'lyrics' ? (
            <LyricsView
              showHeader={false}
              variant="spotify"
              onToggleFocus={onToggleFocus}
              isFocusMode={isFocusMode}
            />
          ) : (
            <Queue />
          )}
        </Suspense>
      </div>
    </div>
  )
}
