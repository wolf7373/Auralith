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
    <div className="flex items-center justify-between px-4 py-2 bg-transparent border-b border-white/10 text-xs text-white/70 select-none flex-shrink-0">
      <div className="flex items-center gap-2">
        <span className="font-bold tracking-wider uppercase text-[10px] text-white/50">
          LYRICS
        </span>
        {isAutoRoman && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[10px] font-medium text-emerald-300 border border-emerald-500/30">
            auto-Roman
          </span>
        )}
        {(isApproximate || durationDiff > 8) && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-medium text-amber-300 border border-amber-500/30">
            Approximate
          </span>
        )}
        {hasNonLatin && !isUrdu && (
          <button
            type="button"
            onClick={onToggleScript}
            className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer transition-colors"
            title={`Current script: ${scriptPreference}. Click to toggle.`}
            aria-label={`Toggle script from ${scriptPreference}`}
          >
            {scriptPreference === 'roman' ? 'Roman' : 'Original'}
          </button>
        )}
        {isUrdu && (
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-200">
            <span>Urdu lipi: Roman/Devanagari version nahi mila</span>
            <button
              type="button"
              onClick={onOpenFind}
              className="underline font-semibold hover:text-white cursor-pointer ml-1"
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
          className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer transition-colors"
          title="Adjust sync offset"
          aria-label="Adjust sync offset"
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onOpenFind}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer transition-colors"
          title="Search / Edit lyrics"
          aria-label="Search lyrics"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        {onToggleFocus && (
          <button
            type="button"
            onClick={onToggleFocus}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer transition-colors"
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
