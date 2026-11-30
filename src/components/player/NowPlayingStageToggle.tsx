import { Disc, Video } from '../ui'

interface NowPlayingStageToggleProps {
  isVideoMode: boolean
  isYouTube: boolean
  /** False while Lyrics or Up next is open in place of the cover (neither pill is lit then). */
  isMediaShown?: boolean
  onSelect: (mode: 'art' | 'video') => void
  className?: string
}

/** Stitch "Cover art | Video" segmented control. Video only exists for YouTube songs. */
export function NowPlayingStageToggle({ isVideoMode, isYouTube, isMediaShown = true, onSelect, className = '' }: NowPlayingStageToggleProps) {
  const showsVideo = isVideoMode && isYouTube
  const options = [
    { id: 'art' as const, label: 'Cover art', icon: Disc, active: isMediaShown && !showsVideo, disabled: false },
    { id: 'video' as const, label: 'Video', icon: Video, active: isMediaShown && showsVideo, disabled: !isYouTube },
  ]

  return (
    <div role="group" aria-label="Cover or video" className={`inline-flex items-center gap-1 p-1 rounded-full bg-[var(--bg-low)] ${className}`}>
      {options.map(({ id, label, icon: Icon, active, disabled }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          disabled={disabled}
          aria-pressed={active}
          title={disabled ? 'Video is only for YouTube songs' : undefined}
          className={`flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            active
              ? 'bg-[var(--bg-highest)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Icon className={`w-4 h-4 ${active ? 'text-[var(--color-primary)]' : ''}`} />
          {label}
        </button>
      ))}
    </div>
  )
}
