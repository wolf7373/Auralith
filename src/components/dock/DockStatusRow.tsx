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
        className={`px-2.5 py-1 rounded-full font-semibold border ${
          !isOfficial
            ? 'bg-[var(--bg-glass)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            : isTierC
              ? 'bg-[var(--aura-3)]/15 text-[var(--text-primary)] border-[var(--aura-3)]/40'
              : isTierB
                ? 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30'
                : 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30'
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

