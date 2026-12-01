import { usePlayerStore } from '../../stores/playerStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { Play, Pause, PressScale } from '../ui'
import { TrackArtwork } from '../player/TrackArtwork'
import { LikeButton } from '../player/LikeButton'
import { cleanArtistName } from '../../utils/cleanArtist'
import { trackBadge, formatClock } from '../../utils/trackBadge'

/**
 * "Continue listening": the last song as a small glass monolith, turned a little in 3D and glowing in that song's
 * aura, with a glowing line for the real position (no fake waveform) and Resume.
 */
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
  const toggle = () => {
    const { play, pause } = usePlayerStore.getState()
    if (isPlaying) pause()
    else void play()
  }

  return (
    <section
      aria-label="Continue listening"
      className="relative rounded-[30px] p-px bg-[linear-gradient(140deg,var(--aura-1),var(--border-subtle)_38%,var(--border-subtle)_62%,var(--aura-2))] shadow-[0_40px_90px_-46px_var(--aura-1)]"
    >
      <div className="relative overflow-hidden rounded-[29px] bg-[var(--bg-glass-strong)] backdrop-blur-xl p-5 md:p-7 flex items-center gap-5 md:gap-8">
        <div aria-hidden className="absolute -left-16 -top-20 w-64 h-64 rounded-full bg-[var(--aura-1)] opacity-25 blur-3xl pointer-events-none" />

        {/* The mini monolith: glass slab, cover floating in its upper part. */}
        <div aria-hidden className="relative shrink-0 w-[92px] md:w-[136px] [perspective:600px]">
          <div className="relative aspect-[1/1.22] rounded-[18px] md:rounded-[24px] glass !border-[var(--border-hover)] [transform:rotateY(16deg)_rotateX(4deg)] shadow-[22px_26px_50px_-24px_var(--aura-1)] overflow-hidden">
            <div className="absolute left-[8%] right-[8%] top-[6.5%] aspect-square rounded-[11px] md:rounded-[16px] overflow-hidden bg-[var(--bg-elevated)]">
              <TrackArtwork key={track.id} track={track} size="hq720" alt="" iconSize="md" />
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[var(--color-primary-tint)] to-transparent" />
            <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,var(--card-glare)_48%,transparent_60%)] opacity-60" />
          </div>
        </div>

        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-label text-[var(--text-secondary)]">{isPlaying ? 'Playing now' : 'Continue listening'}</p>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
              {badge}
            </span>
          </div>
          <h2 className="mt-1 font-display font-extrabold tracking-[-0.02em] leading-[1.08] text-[1.2rem] md:text-[1.7rem] text-[var(--text-primary)] line-clamp-2 break-words">
            {track.title}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)] truncate">{cleanArtistName(track.artist)}</p>

          <div className="mt-3 flex items-center gap-2.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
            <span>{formatClock(currentTime)}</span>
            <div
              role="progressbar"
              aria-label="Playback position"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="relative flex-1 h-[3px] rounded-full bg-[var(--bg-bright)]"
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--aura-2)] to-[var(--aura-1)] shadow-[0_0_10px_var(--aura-1)]"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <span>{formatClock(total)}</span>
          </div>

          <div className="mt-4 flex items-center gap-2.5">
            <PressScale>
              <button
                type="button"
                onClick={toggle}
                className="h-11 pl-4 pr-5 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] text-sm font-bold flex items-center gap-2 shadow-[0_0_30px_-6px_var(--aura-1)] hover:brightness-110 cursor-pointer transition"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                {isPlaying ? 'Pause' : 'Resume'}
              </button>
            </PressScale>
            <LikeButton track={track} className="w-11 h-11 glass" />
          </div>
        </div>
      </div>
    </section>
  )
}
