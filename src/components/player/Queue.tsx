import { useQueueStore } from '../../stores/queueStore'
import { usePlayerStore } from '../../stores/playerStore'
import { Music, Play } from '../ui'

export function Queue() {
  const queue = useQueueStore((s) => s.queue)
  const currentIndex = useQueueStore((s) => s.currentIndex)
  const setCurrentIndex = useQueueStore((s) => s.setCurrentIndex)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const handlePlayIndex = (idx: number) => {
    setCurrentIndex(idx)
    const track = queue[idx]
    if (track) void playTrack(track)
  }

  if (queue.length === 0) {
    return (
      <div className="p-4 text-center text-xs text-neutral-400">
        Queue is empty. Select tracks to add to queue.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 p-3 select-none">
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
          Up Next ({queue.length})
        </span>
      </div>
      <div className="space-y-1 overflow-y-auto max-h-60">
        {queue.map((track, idx) => {
          const isCurrent = idx === currentIndex
          return (
            <div
              key={`${track.id}-${idx}`}
              onClick={() => handlePlayIndex(idx)}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                isCurrent
                  ? 'bg-[#7C5CFF]/15 text-[#7C5CFF] border border-[#7C5CFF]/25'
                  : 'hover:bg-white/5 text-neutral-300'
              }`}
            >
              <span className="w-5 text-center font-mono tabular-nums text-neutral-500">
                {idx + 1}
              </span>
              <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {track.thumbnailUrl ? (
                  <img src={track.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-neutral-500" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{track.title}</p>
                <p className="text-[11px] text-neutral-400 truncate">{track.artist}</p>
              </div>
              <button
                type="button"
                className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-neutral-400 hover:text-white"
                aria-label={`Play ${track.title}`}
              >
                <Play className="w-3 h-3 fill-current ml-0.5" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

