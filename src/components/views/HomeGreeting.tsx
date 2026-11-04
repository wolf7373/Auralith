function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function HomeGreeting() {
  const greeting = getTimeGreeting()

  return (
    <div className="space-y-1">
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
        {greeting}
      </h1>
      <p className="text-sm text-[var(--text-secondary)] font-medium">
        Ready to play it again?
      </p>
    </div>
  )
}

