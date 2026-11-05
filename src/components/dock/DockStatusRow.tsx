import type { Track } from '../../types'
import { Dropdown } from '../ui'

interface DockStatusRowProps {
  currentTrack: Track
  onTryNextMatch: () => void
  onPasteLink: () => void
  onAudioOnly: () => void
  onResetAuto: () => void
}

export function DockStatusRow({
  currentTrack,
  onTryNextMatch,
  onPasteLink,
  onAudioOnly,
  onResetAuto,
}: DockStatusRowProps) {
  const menuItems = [
    { key: 'next', label: 'Try next match', onClick: onTryNextMatch },
    { key: 'paste', label: 'Paste YouTube link', onClick: onPasteLink },
    { key: 'audio', label: 'Use audio only', onClick: onAudioOnly },
    { key: 'reset', label: 'Reset to auto', onClick: onResetAuto },
  ]

  const isOfficial = currentTrack.resolvedFrom === 'official'
  const isTierB = currentTrack.dockTier === 'B'
  const isTierC = currentTrack.dockTier === 'C'

  return (
    <div className="px-4 pb-2 flex items-center justify-between text-[11px] flex-shrink-0">
      <span
        data-testid="dock-playback-chip"
        className={`px-2 py-0.5 rounded-full font-medium border ${
          !isOfficial
            ? 'bg-white/5 text-[var(--text-secondary)] border-white/10'
            : isTierC
              ? 'bg-purple-500/15 text-purple-400 border-purple-500/30'
              : isTierB
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
        }`}
      >
        {!isOfficial
          ? 'Audio only'
          : isTierC
            ? 'Lyric video'
            : isTierB
              ? 'Official video (unverified)'
              : 'Official video'}
      </span>
      <Dropdown items={menuItems}>
        <button
          type="button"
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
        >
          Wrong video?
        </button>
      </Dropdown>
    </div>
  )
}

