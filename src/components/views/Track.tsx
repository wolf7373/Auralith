import type { Track as TrackType } from '../../types'
import { Play, Music, HoverLift, PressScale } from '../ui'

interface TrackProps {
  track: TrackType
  index: number
  isActive?: boolean
  isPlaying?: boolean
  onPlay: (track: TrackType) => void
}

export function Track({ track, index, isActive = false, onPlay }: TrackProps) {
  return (
    <HoverLift>
      <div
        onClick={() => onPlay(track)}
        className={`flex items-center gap-4 px-4 py-3 rounded-2xl transition-colors cursor-pointer select-none ${
          isActive
            ? 'bg-[#7C5CFF]/15 border border-[#7C5CFF]/30'
            : 'bg-white/[0.03] hover:bg-white/[0.07] border border-white/5'
        }`}
      >
        <span className="w-6 text-center text-xs tabular-nums text-neutral-400">
          {index + 1}
        </span>
        <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-white/10 flex-shrink-0 flex items-center justify-center overflow-hidden">
          {track.thumbnailUrl ? (
            <img src={track.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <Music className="w-4 h-4 text-neutral-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium truncate ${isActive ? 'text-[#7C5CFF]' : 'text-[#F7F7FA]'}`}>
            {track.title}
          </p>
          <p className="text-xs text-neutral-400 truncate">{track.artist}</p>
        </div>
        <PressScale>
          <button
            type="button"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-neutral-300 hover:text-white"
            aria-label={`Play ${track.title}`}
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </button>
        </PressScale>
      </div>
    </HoverLift>
  )
}

// Backwards compatibility alias
export const TrackRow = Track

