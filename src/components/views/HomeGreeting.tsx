import { usePlayerStore } from '../../stores/playerStore'

function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function HomeGreeting() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack))

  return (
    <header className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-display md:text-display-lg text-[var(--text-primary)]">{getTimeGreeting()}</h1>
        <p className="mt-1 text-sm md:text-base text-[var(--text-secondary)]">
          {hasTrack ? 'Pick up where you left off.' : 'Search a song or open a file to start.'}
        </p>
      </div>
      <span lang="hi" className="shrink-0 pb-1 text-title md:text-headline text-[var(--color-primary)]">
        नमस्ते
      </span>
    </header>
  )
}
