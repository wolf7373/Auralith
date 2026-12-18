import type { Track } from '../../types'
import { cleanArtistName } from '../../utils/cleanArtist'
import { TrackArtwork } from './TrackArtwork'
import { ListMusic, ChevronRight } from '../ui'

interface NextInQueueCardProps {
  nextTrack: Track | null
  onOpenQueueTab: () => void
}

export function NextInQueueCard({ nextTrack, onOpenQueueTab }: NextInQueueCardProps) {
  if (!nextTrack) {
    return (
      <div className="flex items-center gap-3 p-3 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] select-none">
        <ListMusic className="w-4 h-4 opacity-50" />
        <span>End of queue — no upcoming tracks</span>
      </div>
    )
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenQueueTab}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenQueueTab()
        }
      }}
      className="group flex items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--color-primary-dim)] transition-all cursor-pointer select-none outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
      aria-label={`Next in queue: ${nextTrack.title}. Click to view queue.`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center">
          <TrackArtwork
            track={nextTrack}
            alt={nextTrack.title}
            iconSize="sm"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
            Next in queue
          </div>
          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {nextTrack.title}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">
            {cleanArtistName(nextTrack.artist)}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors flex-shrink-0">
        <span className="text-[11px] font-medium hidden sm:inline">View Up Next</span>
        <ChevronRight className="w-4 h-4" />
      </div>
    </div>
  )
}
