import { useEffect, useRef } from 'react'
import type { Track as TrackType } from '../../types'
import type { SearchResult } from '../../services/search'
import { usePlayerStore } from '../../stores/playerStore'
import { Track } from './Track'
import { SectionHeader } from './SectionHeader'

interface SearchResultsListProps {
  results: SearchResult[]
  currentTrackId?: string
  provider?: string
  hasMore?: boolean
  isLoadingMore?: boolean
  loadMoreError?: string | null
  onLoadMore?: () => void
  onPlayIndex: (index: number) => void
  onAddToQueue: (track: TrackType) => void
  onPlayNext: (track: TrackType) => void
}

export function SearchResultsList({
  results,
  currentTrackId,
  provider,
  hasMore,
  isLoadingMore,
  loadMoreError,
  onLoadMore,
  onPlayIndex,
  onAddToQueue,
  onPlayNext,
}: SearchResultsListProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const userScrolledAtRef = useRef<number>(0)
  const activeTrackRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handleScroll = () => {
      userScrolledAtRef.current = Date.now()
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    if (!currentTrackId) return
    const timeSinceScroll = Date.now() - userScrolledAtRef.current
    if (timeSinceScroll > 4000 && typeof activeTrackRef.current?.scrollIntoView === 'function') {
      activeTrackRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [currentTrackId])

  if (results.length === 0) return null

  return (
    <section aria-label="Song results" className="space-y-3">
      <SectionHeader
        title="Songs"
        hindi="गाने"
        chip={`${results.length} ${results.length === 1 ? 'result' : 'results'}`}
        subtitle={provider && provider !== 'none' ? `From YouTube, via ${provider.split(' (')[0]}` : undefined}
      />

      <div className="space-y-2">
        {results.map((track, i) => {
          const isActive = currentTrackId === track.id
          const resolvedTrack =
            isActive && currentTrack?.id === track.id && currentTrack.duration > 0
              ? { ...track, duration: currentTrack.duration }
              : track

          return (
            <div
              key={`${track.id}-${i}`}
              ref={isActive ? activeTrackRef : null}
              style={{ contentVisibility: 'auto', containIntrinsicSize: '72px' }}
            >
              <Track
                track={resolvedTrack}
                index={i}
                isActive={isActive}
                onPlay={() => onPlayIndex(i)}
                onAddToQueue={onAddToQueue}
                onPlayNext={onPlayNext}
              />
            </div>
          )
        })}
      </div>

      {loadMoreError && (
        <div className="pt-2 text-center text-sm text-[var(--error)] flex items-center justify-center gap-2">
          <span>{loadMoreError}</span>
          {onLoadMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="underline font-semibold cursor-pointer hover:opacity-80"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {hasMore && onLoadMore && (
        <div className="pt-2 pb-4 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="min-h-[44px] px-5 rounded-full text-sm font-semibold bg-[var(--bg-surface)] text-[var(--color-primary-soft)] hover:bg-[var(--bg-elevated)] transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {isLoadingMore ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin" />
                Loading tracks...
              </>
            ) : (
              'Load more tracks (+20)'
            )}
          </button>
        </div>
      )}

      {!hasMore && results.length > 0 && (
        <div className="pt-2 pb-4 text-center text-xs text-[var(--text-muted)]">
          {results.length >= 100 ? 'Maximum 100 tracks reached' : 'No more results'}
        </div>
      )}
    </section>
  )
}
