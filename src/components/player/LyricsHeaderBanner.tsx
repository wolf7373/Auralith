import { AlertCircle } from '../ui'
import type { Track } from '../../types'
import type { LyricsGrade, LyricsSource } from '../../services/lyrics'

interface LyricsHeaderBannerProps {
  currentTrack?: Track | null
  showHeader?: boolean
  grade?: LyricsGrade
  source?: LyricsSource
  captionsLabel?: string
  isApproximate?: boolean
  hasNonLatin?: boolean
  scriptPreference: 'original' | 'roman'
  onSelectScriptPreference: (pref: 'original' | 'roman') => void
  onActivateAlign?: () => void
  onSwitchToAudio?: () => void
}

export function LyricsHeaderBanner({
  currentTrack,
  showHeader,
  grade = 'exact',
  source = 'lrclib',
  captionsLabel,
  isApproximate = false,
  hasNonLatin = false,
  scriptPreference,
  onSelectScriptPreference,
  onActivateAlign,
  onSwitchToAudio,
}: LyricsHeaderBannerProps) {
  return (
    <div className="flex-shrink-0">
      {showHeader && currentTrack && (
        <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">{currentTrack.title}</h3>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{currentTrack.artist}</p>
          </div>
          {hasNonLatin && (
            <div className="flex items-center ml-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => onSelectScriptPreference('original')}
                className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                  scriptPreference === 'original'
                    ? 'bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Original
              </button>
              <button
                type="button"
                onClick={() => onSelectScriptPreference('roman')}
                className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                  scriptPreference === 'roman'
                    ? 'bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Roman
              </button>
            </div>
          )}
        </div>
      )}

      {/* Script toggle for embedded dock view when showHeader is false */}
      {!showHeader && hasNonLatin && (
        <div className="px-3 py-1 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex items-center justify-between text-[10px]">
          <span className="text-[var(--text-muted)]">Script</span>
          <div className="flex items-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => onSelectScriptPreference('original')}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                scriptPreference === 'original'
                  ? 'bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => onSelectScriptPreference('roman')}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                scriptPreference === 'roman'
                  ? 'bg-[var(--color-primary)] text-[var(--text-inverse)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Roman
            </button>
          </div>
        </div>
      )}

      {/* Captions Label Banner */}
      {source === 'captions' && (
        <div className="px-3 py-1.5 bg-blue-500/10 border-b border-blue-500/20 flex items-center text-[11px] text-blue-300">
          <span className="truncate">{captionsLabel || 'Captions (auto, galat ho sakte hain)'}</span>
        </div>
      )}

      {/* Mismatch Banner */}
      {grade === 'mismatch' && (
        <div className="px-3 py-1.5 bg-rose-500/10 border-b border-rose-500/20 flex items-center justify-between gap-2 text-[11px] text-rose-300">
          <span className="flex items-center gap-1.5 truncate">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">Lyrics is video se match nahi</span>
          </span>
          {onSwitchToAudio && currentTrack?.audioVideoId && (
            <button
              type="button"
              onClick={onSwitchToAudio}
              className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-[10px] font-semibold cursor-pointer flex-shrink-0"
            >
              Use audio version for synced lyrics
            </button>
          )}
        </div>
      )}

      {/* Approximate Match Banner */}
      {(grade === 'approximate' || isApproximate) && source !== 'captions' && (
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
    </div>
  )
}
