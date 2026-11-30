import { usePlayerStore } from '../../stores/playerStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { Play, Pause, PressScale } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { LikeButton } from '../player/LikeButton'
import { cleanArtistName } from '../../utils/cleanArtist'
import { trackBadge, formatClock } from '../../utils/trackBadge'

/** Fixed decorative bar heights (%); the amber part is the real position. */
const BAR_HEIGHTS = Array.from({ length: 40 }, (_, i) => Math.round(28 + 72 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))))

/** "Resume playback" hero: the persisted current track and position (real data, rehydrated paused). */
export function HomeResumeCard() {
  const track = usePlayerStore((s) => s.currentTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const duration = usePlayerStore((s) => s.duration)
  const vault = useLibraryStore((s) => s.localVaultMeta)

  if (!track) return null

  const total = duration || track.duration || 0
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0
  const badge = trackBadge(track, vault)
  const sourceLabel = badge === 'YT' ? 'YouTube' : badge === 'Local' ? 'Local file' : `Local file, ${badge}`
  const toggle = () => {
    const { play, pause } = usePlayerStore.getState()
    if (isPlaying) pause()
    else void play()
  }

  return (
    <section
      aria-label="Last played"
      className="relative overflow-hidden rounded-3xl bg-[var(--bg-surface)] p-5 md:p-6 shadow-[var(--shadow-card)]"
    >
      <div aria-hidden className="absolute -inset-16 opacity-30 blur-3xl pointer-events-none">
        <TrackArtwork key={`glow-${track.id}`} track={track} alt="" iconSize="lg" />
      </div>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[var(--bg-surface)]/40 to-[var(--bg-surface)]/90" />

      <div className="relative flex items-center justify-between gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-lowest)]/60 font-medium text-[var(--text-primary)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
          {sourceLabel}
        </span>
        <span className="tabular-nums text-[var(--text-secondary)]">
          {isPlaying ? 'Playing now' : `Paused at ${formatClock(currentTime)}`}
        </span>
      </div>

      <div className="relative mt-4 flex items-center gap-4">
        <div className="w-20 h-20 md:w-24 md:h-24 shrink-0 rounded-2xl overflow-hidden bg-[var(--bg-elevated)] shadow-lg">
          <TrackArtwork key={track.id} track={track} alt={track.title} iconSize="md" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--color-primary-soft)]">Last played</p>
          <h2 className="mt-0.5 text-title md:text-headline text-[var(--text-primary)] truncate">{track.title}</h2>
          <p className="text-sm text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>
        </div>
      </div>

      <div className="relative mt-5 flex items-center gap-3 text-xs tabular-nums text-[var(--text-secondary)]">
        <span>{formatClock(currentTime)}</span>
        <div
          role="progressbar"
          aria-label="Playback position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="flex-1 flex items-center justify-between h-6"
        >
          {BAR_HEIGHTS.map((h, i) => (
            <span
              key={i}
              className={`w-[3px] md:w-1 rounded-full transition-colors ${
                (i + 0.5) / BAR_HEIGHTS.length <= progress ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-bright)]'
              }`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <span>{formatClock(total)}</span>
      </div>

      <div className="relative mt-5 flex items-center gap-3">
        <PressScale className="flex-1">
          <button
            type="button"
            onClick={toggle}
            className="w-full h-12 rounded-full bg-[var(--color-primary)] text-[var(--on-accent)] font-bold flex items-center justify-center gap-2 shadow-[var(--shadow-amber)] hover:brightness-110 cursor-pointer transition"
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
            {isPlaying ? 'Pause' : 'Resume playback'}
          </button>
        </PressScale>
        <LikeButton track={track} className="w-12 h-12 bg-[var(--bg-highest)]/70" />
      </div>
    </section>
  )
}
