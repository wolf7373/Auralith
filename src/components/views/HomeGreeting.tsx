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
      <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.02] text-[2.5rem] md:text-[3.5rem] text-[var(--text-primary)]">
        {getTimeGreeting()}
      </h1>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5 text-sm md:text-base text-[var(--text-secondary)]">
        <span lang="hi" className="font-semibold text-[var(--color-primary-soft)]">
          नमस्ते
        </span>
        <span>{hasTrack ? 'Pick up where you left off.' : 'Search a song or open a file to start.'}</span>
      </p>
    </header>
  )
}
