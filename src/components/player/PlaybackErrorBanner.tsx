import { usePlayerStore } from '../../stores/playerStore'
import { AlertCircle } from '../ui/Icons'

function formatPlaybackFailureReason(reason: string): string {
  if (/embedded playback disallowed|playback restricted by video owner/i.test(reason)) {
    return 'Video playback is restricted by the owner.'
  }
  return reason
}

export function PlaybackErrorBanner() {
  const status = usePlayerStore((s) => s.status)
  const errorMessage = usePlayerStore((s) => s.errorMessage)
  const consecutiveSkips = usePlayerStore((s) => s.consecutiveSkips)
  const consecutiveFailureReasons = usePlayerStore((s) => s.consecutiveFailureReasons)
  const retryCurrentTrack = usePlayerStore((s) => s.retryCurrentTrack)
  const skipToNext = usePlayerStore((s) => s.skipToNext)

  const isStoppedAfterFailures =
    status === 'error' && (consecutiveSkips >= 3 || (errorMessage && /consecutive/i.test(errorMessage)))
  const isSearchProviderError =
    status === 'error' && !!errorMessage && /search/i.test(errorMessage)

  if (!isStoppedAfterFailures && !isSearchProviderError) return null

  return (
    <div
      role="alert"
      data-testid="playback-failure-banner"
      className="w-full bg-[var(--color-danger)]/12 backdrop-blur-xl border-b border-[var(--color-danger)]/30 text-[var(--text-primary)] px-4 py-2 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 select-none z-40 transition-all animate-in fade-in"
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 text-[var(--color-danger)] flex-shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-semibold text-[var(--text-primary)]">
            {isSearchProviderError ? 'Search is temporarily unavailable' : 'Playback stopped: 3 consecutive tracks failed to play'}
          </p>
          {isSearchProviderError ? (
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              Could not reach search right now. Tap Retry to try again.
            </p>
          ) : (
            consecutiveFailureReasons.length > 0 && (
              <ul className="text-[11px] text-[var(--text-secondary)] list-disc list-inside mt-0.5 truncate">
                {consecutiveFailureReasons.map((f, i) => (
                  <li key={i} className="truncate">
                    {f.title}: {formatPlaybackFailureReason(f.reason)}
                  </li>
                ))}
              </ul>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
        <button
          type="button"
          onClick={() => void retryCurrentTrack()}
          className="h-8 px-3.5 rounded-full bg-[var(--color-danger)] text-xs font-semibold text-[var(--on-accent)] hover:opacity-90 transition-colors cursor-pointer"
        >
          Retry
        </button>
        <button
          type="button"
          onClick={() => void skipToNext()}
          className="h-8 px-3.5 rounded-full glass hover:border-[var(--border-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          Skip to next
        </button>
      </div>
    </div>
  )
}
