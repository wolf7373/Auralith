interface AmbientBackgroundProps {
  glowColor?: string
}

export function AmbientBackground({ glowColor = 'rgba(16, 185, 129, 0.12)' }: AmbientBackgroundProps) {
  return (
    <div
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden transition-all duration-1000 ease-out"
      aria-hidden="true"
    >
      <div
        className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full blur-[140px] opacity-70"
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, rgba(7, 9, 14, 0) 70%)`,
        }}
      />
      <div
        className="absolute top-[40%] -right-[10%] w-[500px] h-[500px] rounded-full blur-[160px] opacity-40"
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, rgba(7, 9, 14, 0) 70%)`,
        }}
      />
    </div>
  )
}

