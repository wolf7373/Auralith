import { useEffect, useRef } from 'react'
import type { Track as TrackType } from '../../types'
import type { SearchResult } from '../../services/search'
import { usePlayerStore } from '../../stores/playerStore'
import { Track } from './Track'

interface SearchResultsListProps {
  results: SearchResult[]
  currentTrackId?: string
  provider?: string
  hasMore?: boolean
  isLoadingMore?: boolean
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
    <div className="space-y-3 pt-2">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] px-1">
        <span>Found {results.length} tracks</span>
        {provider && provider !== 'none' && (
          <span className="font-mono text-[11px] text-[var(--text-muted)] bg-white/5 px-2 py-0.5 rounded">
            via {provider}
          </span>
        )}
      </div>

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
              style={{ contentVisibility: 'auto', containIntrinsicSize: '56px' }}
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

      {hasMore && onLoadMore && (
        <div className="pt-2 pb-4 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--color-primary)] transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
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
    </div>
  )
}
