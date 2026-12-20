import { Maximize2, Minimize2, Search, Sliders } from '../ui'
import type { DetectedScript } from '../../services/lyrics'

interface SpotifyLyricsHeaderProps {
  hasNonLatin: boolean
  scriptPreference: 'original' | 'roman'
  detectedScript?: DetectedScript
  onToggleScript: () => void
  onToggleSync: () => void
  onOpenFind: () => void
  onToggleFocus?: () => void
  isFocusMode?: boolean
  isApproximate?: boolean
  durationDiff?: number
  isAutoRoman?: boolean
}

export function SpotifyLyricsHeader({
  hasNonLatin,
  scriptPreference,
  detectedScript,
  onToggleScript,
  onToggleSync,
  onOpenFind,
  onToggleFocus,
  isFocusMode,
  isApproximate = false,
  durationDiff = 0,
  isAutoRoman = false,
}: SpotifyLyricsHeaderProps) {
  const isUrdu = detectedScript === 'shahmukhi'

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-transparent text-xs text-[var(--text-secondary)] select-none flex-shrink-0">
      <div className="flex items-center gap-2">
        {isAutoRoman && (
          <span className="px-2 py-0.5 rounded-full bg-[var(--success)]/15 text-[10px] font-semibold text-[var(--success)] border border-[var(--success)]/30">
            auto-Roman
          </span>
        )}
        {(isApproximate || durationDiff > 8) && (
          <span className="px-2 py-0.5 rounded-full bg-[var(--warning)]/15 text-[10px] font-semibold text-[var(--warning)] border border-[var(--warning)]/30">
            Approximate
          </span>
        )}
        {hasNonLatin && !isUrdu && (
          <button
            type="button"
            onClick={onToggleScript}
            className="px-3 py-1 rounded-full glass hover:border-[var(--border-hover)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            title={`Current script: ${scriptPreference}. Click to toggle.`}
            aria-label={`Toggle script from ${scriptPreference}`}
          >
            {scriptPreference === 'roman' ? 'Roman' : 'Original'}
          </button>
        )}
        {isUrdu && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--warning)]/15 border border-[var(--warning)]/30 text-[11px] text-[var(--warning)]">
            <span>Urdu script: no Roman or Devanagari version found</span>
            <button
              type="button"
              onClick={onOpenFind}
              className="underline font-semibold hover:text-[var(--text-primary)] cursor-pointer ml-1"
            >
              Try another version
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSync}
          className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          title="Adjust sync offset"
          aria-label="Adjust sync offset"
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onOpenFind}
          className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
          title="Search / Edit lyrics"
          aria-label="Search lyrics"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        {onToggleFocus && (
          <button
            type="button"
            onClick={onToggleFocus}
            className="w-9 h-9 flex items-center justify-center rounded-full glass text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            title={isFocusMode ? 'Exit focus mode (Esc)' : 'Expand to full screen lyrics'}
            aria-label={isFocusMode ? 'Exit focus mode' : 'Expand focus mode'}
          >
            {isFocusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
    </div>
  )
}
