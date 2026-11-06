import { useQueueStore } from '../../stores/queueStore'
import { Shuffle, PressScale, toast } from '../ui'

interface ShuffleButtonProps {
  className?: string
  iconClassName?: string
}

export function ShuffleButton({
  className = 'w-9 h-9 min-h-[44px] min-w-[44px]',
  iconClassName = 'w-4 h-4',
}: ShuffleButtonProps) {
  const shuffle = useQueueStore((s) => s.shuffle)
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle)

  const handleToggle = () => {
    const nextVal = !shuffle
    toggleShuffle()
    toast.info(nextVal ? 'Shuffle on' : 'Shuffle off')
  }

  const label = shuffle ? 'Shuffle: On' : 'Shuffle: Off'

  return (
    <PressScale>
      <button
        type="button"
        onClick={handleToggle}
        className={`${className} rounded-full flex flex-col items-center justify-center relative transition-colors cursor-pointer ${
          shuffle
            ? 'text-[var(--color-primary)] bg-[var(--accent-glow-subtle)] shadow-sm'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
        title={label}
        aria-label={label}
      >
        <Shuffle className={iconClassName} />
        {shuffle && (
          <span
            data-testid="shuffle-dot"
            className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]"
          />
        )}
      </button>
    </PressScale>
  )
}

