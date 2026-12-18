import { usePlayerStore } from '../../stores/playerStore'

function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** The greeting set big in Unbounded, with नमस्ते as a small subtitle under it. */
export function HomeGreeting() {
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack))

  return (
    <header className="min-w-0">
      <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.08] text-[1.85rem] md:text-[2rem] text-[var(--text-primary)]">
        {getTimeGreeting()}
      </h1>
      <p className="mt-1.5 text-sm md:text-base text-[var(--text-primary)]/80">
        {hasTrack ? 'Pick up where you left off.' : 'Search a song or open a file to start.'}
      </p>
    </header>
  )
}
