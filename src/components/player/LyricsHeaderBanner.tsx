import { AlertCircle } from '../ui'
import type { Track } from '../../types'

interface LyricsHeaderBannerProps {
  currentTrack?: Track | null
  showHeader?: boolean
  isApproximate?: boolean
  onActivateAlign?: () => void
}

export function LyricsHeaderBanner({
  currentTrack,
  showHeader,
  isApproximate,
  onActivateAlign,
}: LyricsHeaderBannerProps) {
  return (
    <>
      {showHeader && currentTrack && (
        <div className="px-4 py-2 border-b border-[var(--border-subtle)]">
          <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">{currentTrack.title}</h3>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{currentTrack.artist}</p>
        </div>
      )}

      {isApproximate && (
        <div className="px-3 py-1.5 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between text-[11px] text-amber-300">
          <span className="flex items-center gap-1.5 truncate">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-medium border border-amber-500/30">
              Match approximate hai
            </span>
            <span className="truncate">Lyrics off ho sakti hain (video ka cut alag hai)</span>
          </span>
          {onActivateAlign && (
            <button
              type="button"
              onClick={onActivateAlign}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-[10px] font-semibold cursor-pointer"
            >
              Align
            </button>
          )}
        </div>
      )}
    </>
  )
}

