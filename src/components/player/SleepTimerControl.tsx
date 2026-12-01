import { useSleepStore, type SleepTimerOption } from '../../stores/sleepStore'
import { Dropdown, Moon, PressScale, type DropdownItem } from '../ui'

function formatRemaining(totalSecs: number): string {
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const OPTIONS: { key: Exclude<SleepTimerOption, 'off'>; label: string }[] = [
  { key: '15', label: '15 Minutes' },
  { key: '30', label: '30 Minutes' },
  { key: '45', label: '45 Minutes' },
  { key: '60', label: '60 Minutes' },
  { key: 'end_of_track', label: 'End of track' },
]

interface SleepTimerControlProps {
  className?: string
  showBadge?: boolean
  /** 'icon': moon + small m:ss badge (player bar). 'row': moon + "Sleep timer" / "12m left" text (Now Playing). */
  variant?: 'icon' | 'row'
}

export function SleepTimerControl({ className = '', showBadge = true, variant = 'icon' }: SleepTimerControlProps) {
  const option = useSleepStore((s) => s.option)
  const remainingSeconds = useSleepStore((s) => s.remainingSeconds)
  const setTimer = useSleepStore((s) => s.setTimer)

  const isTimerActive = option !== 'off'
  const isEndOfTrack = option === 'end_of_track'

  const items: DropdownItem[] = [
    {
      key: 'title',
      type: 'group',
      label: <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Sleep Timer</span>,
      children: [
        ...OPTIONS.map((o) => ({
          key: o.key,
          label: (
            <div className="flex items-center justify-between w-36 py-0.5">
              <span>{o.label}</span>
              {option === o.key && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />}
            </div>
          ),
          onClick: () => setTimer(o.key),
        })),
        { type: 'divider' },
        {
          key: 'off',
          label: <span className={isTimerActive ? 'text-[var(--error)] font-medium' : 'text-[var(--text-muted)]'}>Turn off timer</span>,
          disabled: !isTimerActive,
          onClick: () => setTimer('off'),
        },
      ],
    },
  ]

  const title = isTimerActive
    ? isEndOfTrack
      ? 'Sleep Timer: End of track'
      : `Sleep Timer: ${formatRemaining(remainingSeconds)} remaining`
    : 'Set Sleep Timer'
  const rowText = !isTimerActive
    ? 'Sleep timer'
    : isEndOfTrack
      ? 'End of track'
      : `${Math.max(1, Math.ceil(remainingSeconds / 60))}m left`

  const buttonClass =
    variant === 'row'
      ? `flex items-center gap-2 h-11 px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer select-none hover:bg-[var(--bg-elevated)] ${
          isTimerActive ? 'text-[var(--color-primary)]' : 'text-[var(--text-primary)]'
        }`
      : `flex items-center gap-1.5 h-11 px-2.5 rounded-xl transition-all cursor-pointer select-none ${
          isTimerActive
            ? 'bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] border border-[var(--color-primary)]/40 shadow-sm'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] border border-transparent'
        }`

  return (
    // In the Now Playing drawer the video is drawn above the drawer: the menu must not open over it.
    <Dropdown items={items} avoid="#video-nowplaying-anchor">
      <div>
        <PressScale>
          <button type="button" className={`${buttonClass} ${className}`} title={title} aria-label={isTimerActive ? title : 'Sleep Timer'}>
            <Moon
              className={`${variant === 'row' ? 'w-5 h-5 text-[var(--color-primary-soft)]' : 'w-4 h-4'} ${isTimerActive ? 'fill-current' : ''}`}
            />
            {variant === 'row' ? (
              <span className="tabular-nums">{rowText}</span>
            ) : (
              showBadge &&
              isTimerActive && (
                <span className="text-[11px] font-mono font-medium leading-none">
                  {isEndOfTrack ? 'Track' : formatRemaining(remainingSeconds)}
                </span>
              )
            )}
          </button>
        </PressScale>
      </div>
    </Dropdown>
  )
}
