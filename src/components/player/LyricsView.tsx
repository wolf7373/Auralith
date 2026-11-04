import { usePlayerStore } from '../../stores/playerStore'
import { Music } from '../ui'

interface LyricsViewProps {
  showHeader?: boolean
}

export function LyricsView({ showHeader = false }: LyricsViewProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)

  return (
    <div className="flex-1 flex flex-col justify-center items-center text-center p-6 space-y-4 select-none min-h-0">
      {showHeader && (
        <div className="space-y-1 mb-2">
          <h3 className="text-base font-semibold text-[var(--text-primary)] truncate max-w-xs">
            {currentTrack?.title || 'No Track Selected'}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] truncate max-w-xs">
            {currentTrack?.artist || 'Ready to play'}
          </p>
        </div>
      )}

      <div className="w-12 h-12 rounded-2xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] mb-1">
        <Music className="w-6 h-6" />
      </div>

      <div className="space-y-1.5 max-w-xs">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Synced lyrics Phase 5 mein aayengi
        </p>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          LRC timestamp sync, active word-by-word highlights, and synchronized autoscroll will be available in Phase 5.
        </p>
      </div>

      <div className="pt-2">
        <span className="text-[11px] font-mono text-[var(--accent-primary)] bg-[var(--accent-glow-subtle)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">
          Phase 5 Feature
        </span>
      </div>
    </div>
  )
}
