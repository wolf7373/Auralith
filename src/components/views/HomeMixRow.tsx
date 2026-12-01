import type { Track } from '../../types'
import { RefreshCw, Skeleton } from '../ui'
import { HomeTrackCard } from './HomeTrackCard'
import { playMix } from './playMix'

const ROW = '-mx-6 px-6 scroll-px-6 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar'

interface HomeMixRowProps {
  status: string
  tracks: Track[]
  /** Shown with a "Try again" button. */
  errorText: string
  offlineText: string
  onRetry: () => void
}

/** The body of a Home mix (For you this week, moods): cards when ready, placeholders while building, or an error. */
export function HomeMixRow({ status, tracks, errorText, offlineText, onRetry }: HomeMixRowProps) {
  if (status === 'ready') {
    return (
      <div className={ROW}>
        {tracks.map((track, i) => (
          <HomeTrackCard key={track.id} track={track} onPlay={() => playMix(tracks, i)} />
        ))}
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div className={ROW}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="shrink-0 w-36 md:w-44 space-y-2">
            <Skeleton className="aspect-square w-full" rounded="lg" />
            <Skeleton height={12} width="80%" />
            <Skeleton height={10} width="50%" />
          </div>
        ))}
      </div>
    )
  }

  if (status !== 'error' && status !== 'offline') return null

  return (
    <div role="status" className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-3">
      <p className="text-sm text-[var(--text-secondary)]">{status === 'offline' ? offlineText : errorText}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-highest)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-elevated)] active:scale-95 transition"
      >
        <RefreshCw className="w-4 h-4" />
        Try again
      </button>
    </div>
  )
}
