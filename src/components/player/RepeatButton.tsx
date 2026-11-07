import { useQueueStore, type RepeatMode } from '../../stores/queueStore'
import { Repeat, Repeat1, PressScale, toast } from '../ui'

interface RepeatButtonProps {
  className?: string
  iconClassName?: string
}

export function RepeatButton({
  className = 'w-9 h-9 min-h-[44px] min-w-[44px]',
  iconClassName = 'w-4 h-4',
}: RepeatButtonProps) {
  const repeatMode = useQueueStore((s) => s.repeatMode)
  const cycleRepeatMode = useQueueStore((s) => s.cycleRepeatMode)

  const handleCycle = () => {
    const order: RepeatMode[] = ['off', 'all', 'one']
    const nextIdx = (order.indexOf(repeatMode) + 1) % order.length
    const nextMode = order[nextIdx] ?? 'off'
    cycleRepeatMode()

    if (nextMode === 'one') toast.info('Repeat one')
    else if (nextMode === 'all') toast.info('Repeat all')
    else toast.info('Repeat off')
  }

  const label =
    repeatMode === 'one' ? 'Repeat: One' : repeatMode === 'all' ? 'Repeat: All' : 'Repeat: Off'

  return (
    <PressScale>
      <button
        type="button"
        onClick={handleCycle}
        className={`${className} rounded-full flex flex-col items-center justify-center relative transition-colors cursor-pointer ${
          repeatMode !== 'off'
            ? 'text-[var(--color-primary)] bg-[var(--accent-glow-subtle)] border border-[var(--color-primary)]/30 shadow-sm'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
        title={label}
        aria-label={label}
      >
        {repeatMode === 'one' ? (
          <Repeat1 className={iconClassName} />
        ) : (
          <Repeat className={iconClassName} />
        )}
        {repeatMode === 'all' && (
          <span
            data-testid="repeat-dot"
            className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]"
          />
        )}
        {repeatMode === 'one' && (
          <span
            data-testid="repeat-one-badge"
            className="absolute -top-0.5 -right-0.5 text-[9px] font-bold bg-[var(--color-primary)] text-[var(--bg-base)] rounded-full w-3.5 h-3.5 flex items-center justify-center leading-none"
          >
            1
          </span>
        )}
      </button>
    </PressScale>
  )
}

