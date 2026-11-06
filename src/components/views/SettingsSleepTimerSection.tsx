import { useSleepStore, type SleepTimerOption } from '../../stores/sleepStore'
import { Moon } from '../ui'

const OPTIONS: { id: SleepTimerOption; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: '15', label: '15 min' },
  { id: '30', label: '30 min' },
  { id: '45', label: '45 min' },
  { id: '60', label: '60 min' },
  { id: 'end_of_track', label: 'End of track' },
]

export function SettingsSleepTimerSection() {
  const option = useSleepStore((s) => s.option)
  const remainingSeconds = useSleepStore((s) => s.remainingSeconds)
  const setTimer = useSleepStore((s) => s.setTimer)

  const isTimerActive = option !== 'off'
  const mins = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  const formattedTime = `${mins}:${secs.toString().padStart(2, '0')}`

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-[var(--color-primary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Sleep Timer</h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Automatically fade out and stop playback after duration
          </p>
        </div>
        {isTimerActive && (
          <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-[var(--accent-glow-subtle)] text-[var(--color-primary)] font-semibold border border-[var(--color-primary)]/30">
            {option === 'end_of_track' ? 'End of track' : `${formattedTime} remaining`}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
        {OPTIONS.map((item) => {
          const isSelected = option === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTimer(item.id)}
              className={`py-2 px-2.5 rounded-xl border text-xs font-medium text-center transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--accent-glow-subtle)] border-[var(--color-primary)] text-[var(--color-primary)] font-semibold shadow-sm'
                  : 'bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-primary)]/40'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}

