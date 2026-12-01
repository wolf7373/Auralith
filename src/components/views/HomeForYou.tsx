import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useWeeklyMix } from '../../hooks/useWeeklyMix'
import { Play, RefreshCw, Skeleton, Sparkles } from '../ui'
import { HomeTrackCard } from './HomeTrackCard'
import { SectionHeader } from './SectionHeader'

const ROW = '-mx-6 px-6 scroll-px-6 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar'

/** "For you this week": new songs from the artists this user plays most, rebuilt every Monday. */
export function HomeForYou() {
  const { status, tracks, rebuild } = useWeeklyMix()
  const playTrack = usePlayerStore((s) => s.playTrack)

  const playAt = (index: number) => {
    useQueueStore.getState().setQueue(tracks, index)
    const t = tracks[index]
    if (t) void playTrack(t)
  }

  const subtitle =
    status === 'ready'
      ? `${tracks.length} new songs from artists you play, new every Monday`
      : status === 'loading'
      ? 'Building your mix…'
      : undefined

  return (
    <section className="space-y-3" aria-busy={status === 'loading'}>
      <SectionHeader
        title="For you this week"
        hindi="आपके लिए"
        icon={<Sparkles className="w-5 h-5 text-[var(--color-primary)]" />}
        subtitle={subtitle}
        action={status === 'ready' ? { label: 'Play mix', onClick: () => playAt(0), icon: <Play className="w-4 h-4 fill-current" /> } : undefined}
      />

      {status === 'ready' && (
        <div className={ROW}>
          {tracks.map((track, i) => (
            <HomeTrackCard key={track.id} track={track} onPlay={() => playAt(i)} />
          ))}
        </div>
      )}

      {status === 'loading' && (
        <div className={ROW}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="shrink-0 w-36 md:w-44 space-y-2">
              <Skeleton className="aspect-square w-full" rounded="lg" />
              <Skeleton height={12} width="80%" />
              <Skeleton height={10} width="50%" />
            </div>
          ))}
        </div>
      )}

      {status === 'empty' && (
        <div className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-1">
          <p className="text-sm font-medium text-[var(--text-primary)]">Your weekly mix starts after 3 songs</p>
          <p className="text-xs text-[var(--text-muted)]">Play a few songs you like and new ones by similar artists show up here.</p>
        </div>
      )}

      {(status === 'error' || status === 'offline') && (
        <div role="status" className="p-6 rounded-3xl bg-[var(--bg-low)] text-center space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {status === 'offline'
              ? 'You are offline. Your mix is built when the connection is back.'
              : 'The mix could not be built: the song servers did not answer. Try again in a moment.'}
          </p>
          <button
            type="button"
            onClick={rebuild}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-highest)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-elevated)] active:scale-95 transition"
          >
            <RefreshCw className="w-4 h-4" />
            Try again
          </button>
        </div>
      )}
    </section>
  )
}
