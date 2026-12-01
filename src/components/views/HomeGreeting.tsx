import { usePlayerStore } from '../../stores/playerStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { getDaypart } from '../../services/reco/daypart'
import { Radio } from '../ui'

export function HomeGreeting() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack))
  const radioEnabled = useSettingsStore((s) => s.radioEnabled)
  const daypart = getDaypart()

  return (
    <header className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-display md:text-display-lg text-[var(--text-primary)]">{daypart.greeting}</h1>
        <p className="mt-1 text-sm md:text-base text-[var(--text-secondary)]">
          {hasTrack ? 'Pick up where you left off.' : 'Search a song or open a file to start.'}
        </p>
        {radioEnabled && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            Radio leans towards {daypart.leaning} right now
          </p>
        )}
      </div>
      <span lang="hi" className="shrink-0 pb-1 text-title md:text-headline text-[var(--color-primary)]">
        नमस्ते
      </span>
    </header>
  )
}
