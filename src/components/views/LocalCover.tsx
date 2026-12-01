import type { Track } from '../../types'

/** Stable hue (0-359) from a string, so the same file always gets the same cover; ids that differ by one character still land far apart on the wheel. */
function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return (Math.abs(h) * 137) % 360
}

/**
 * Cover for a local file that has no artwork: an aura gradient turned to a hue of its own, with the title's first
 * letter set big (top left when small, so the source badge doesn't cover it; top right where a title sits over the
 * bottom and a badge on the top left). Only a picture, nothing claimed about the file.
 */
export function LocalCover({ track, small = false, topRight = false }: { track: Pick<Track, 'id' | 'title'>; small?: boolean; topRight?: boolean }) {
  const hue = hash(track.id)
  const letter = Array.from(track.title.trim())[0]?.toUpperCase() ?? '♪'
  return (
    <span
      aria-hidden
      className={`absolute inset-0 flex ${small ? 'items-start p-1.5' : topRight ? 'items-start justify-end p-3' : 'items-end p-3'} bg-[linear-gradient(140deg,var(--aura-1),var(--aura-3)_55%,var(--bg-base))]`}
      style={{ filter: `hue-rotate(${hue}deg) saturate(0.9)` }}
    >
      <span className={`font-display font-extrabold leading-none text-[var(--text-primary)] opacity-90 mix-blend-overlay ${small ? 'text-2xl' : 'text-[3.2rem]'}`}>{letter}</span>
    </span>
  )
}
