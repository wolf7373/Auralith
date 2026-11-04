import type { Track as TrackType } from '../../types'
import type { SearchResult } from '../../services/search'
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
        {results.map((track, i) => (
          <Track
            key={`${track.id}-${i}`}
            track={track}
            index={i}
            isActive={currentTrackId === track.id}
            onPlay={() => onPlayIndex(i)}
            onAddToQueue={onAddToQueue}
            onPlayNext={onPlayNext}
          />
        ))}
      </div>
    </div>
  )
}

