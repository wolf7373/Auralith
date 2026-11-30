import { useState, lazy, Suspense } from 'react'
import { NowPlayingPanelTabs } from '../player/NowPlayingPanelTabs'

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
    <div className="h-full flex flex-col bg-[var(--bg-surface)] rounded-3xl overflow-hidden min-h-0 shadow-[var(--shadow-card)]">
      <div className="p-2 flex-shrink-0">
        <NowPlayingPanelTabs active={currentTab} onSelect={handleTabSelect} />
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading...</div>}>
          {currentTab === 'lyrics' ? (
            <LyricsView showHeader={false} variant="spotify" onToggleFocus={onToggleFocus} isFocusMode={isFocusMode} />
          ) : (
            <Queue />
          )}
        </Suspense>
      </div>
    </div>
  )
}
