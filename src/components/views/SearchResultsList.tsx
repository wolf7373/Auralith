import { useEffect, useRef } from 'react'
import type { Track as TrackType } from '../../types'
import type { SearchResult } from '../../services/search'
import { usePlayerStore } from '../../stores/playerStore'
import { Track } from './Track'

interface SearchResultsListProps {
  results: SearchResult[]
  currentTrackId?: string
  provider?: string
  onPlayIndex: (index: number) => void
  onAddToQueue: (track: TrackType) => void
  onPlayNext: (track: TrackType) => void
}

export function SearchResultsList({
  results,
  currentTrackId,
  provider,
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
    </div>
  )
}
