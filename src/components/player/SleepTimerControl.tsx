import { useSleepStore } from '../../stores/sleepStore'
import { Dropdown, Moon, PressScale, type DropdownItem } from '../ui'

function formatRemaining(totalSecs: number): string {
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

interface SleepTimerControlProps {
  className?: string
  showBadge?: boolean
}

export function SleepTimerControl({ className = '', showBadge = true }: SleepTimerControlProps) {
  const option = useSleepStore((s) => s.option)
  const remainingSeconds = useSleepStore((s) => s.remainingSeconds)
  const setTimer = useSleepStore((s) => s.setTimer)

  const isTimerActive = option !== 'off'

  const items: DropdownItem[] = [
    {
      key: 'title',
      type: 'group',
      label: <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Sleep Timer</span>,
      children: [
        {
          key: '15',
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>15 Minutes</span>
              {option === '15' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer('15'),
        },
        {
          key: '30',
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>30 Minutes</span>
              {option === '30' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer('30'),
        },
        {
          key: '45',
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>45 Minutes</span>
              {option === '45' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer('45'),
        },
        {
          key: '60',
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>60 Minutes</span>
              {option === '60' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer('60'),
        },
        {
          key: 'end_of_track',
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>End of track</span>
              {option === 'end_of_track' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer('end_of_track'),
        },
        {
          type: 'divider',
        },
        {
          key: 'off',
          label: <span className={isTimerActive ? 'text-red-400 font-medium' : 'text-[var(--text-muted)]'}>Turn off timer</span>,
          disabled: !isTimerActive,
          onClick: () => setTimer('off'),
        },
      ],
    },
  ]

  return (
    // In the Now Playing drawer the video is drawn above the drawer: the menu must not open over it.
    <Dropdown items={items} avoid="#video-nowplaying-anchor">
      <div>
        <PressScale>
          <button
            type="button"
            className={`flex items-center gap-1.5 h-11 px-2.5 rounded-xl transition-all cursor-pointer select-none ${
              isTimerActive
                ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/40 shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 border border-transparent'
            } ${className}`}
            title={
              isTimerActive
                ? option === 'end_of_track'
                  ? 'Sleep Timer: End of track'
                  : `Sleep Timer: ${formatRemaining(remainingSeconds)} remaining`
                : 'Set Sleep Timer'
            }
            aria-label="Sleep Timer"
          >
            <Moon className={`w-4 h-4 ${isTimerActive ? 'fill-current' : ''}`} />
            {showBadge && isTimerActive && (
              <span className="text-[11px] font-mono font-medium leading-none">
                {option === 'end_of_track' ? 'Track' : formatRemaining(remainingSeconds)}
              </span>
            )}
          </button>
        </PressScale>
      </div>
    </Dropdown>
  )
}
