import { usePlayerStore } from '../../stores/playerStore'
import { Play } from '../ui'

export function AutoplayBlockedBanner() {
  const isAutoplayBlocked = usePlayerStore((s) => s.isAutoplayBlocked)
  const play = usePlayerStore((s) => s.play)

  if (!isAutoplayBlocked) return null

  return (
    <div
      role="alert"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--color-primary)] text-[var(--bg-base)] shadow-2xl animate-pulse select-none"
    >
      <span className="text-xs font-semibold">Autoplay blocked by browser</span>
      <button
        type="button"
        onClick={() => void play()}
        className="px-3 py-1 rounded-xl bg-[var(--bg-base)] text-[var(--color-primary)] text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-90 cursor-pointer"
        aria-label="Tap to play"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>Tap to play</span>
      </button>
    </div>
  )
}

