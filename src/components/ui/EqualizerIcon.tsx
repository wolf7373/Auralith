/** Compact 3-bar equalizer icon; animates when playing and stays static when paused or reduced motion is on. */
export function EqualizerIcon({ isPlaying = false, className = '' }: { isPlaying?: boolean; className?: string }) {
  const anim = isPlaying ? 'animate-pulse motion-reduce:animate-none' : ''
  return (
    <span aria-hidden="true" className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center shrink-0 ${className}`}>
      <span className={`w-[2.5px] rounded-full bg-[var(--aura-1)] ${isPlaying ? 'h-3' : 'h-1.5'} ${anim}`} />
      <span className={`w-[2.5px] rounded-full bg-[var(--aura-1)] ${isPlaying ? 'h-3.5' : 'h-2.5'} ${anim} [animation-delay:150ms]`} />
      <span className={`w-[2.5px] rounded-full bg-[var(--aura-1)] ${isPlaying ? 'h-2' : 'h-1'} ${anim} [animation-delay:300ms]`} />
    </span>
  )
}
