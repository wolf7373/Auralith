import { useWeeklyMix } from '../../hooks/useWeeklyMix'
import { Play, Sparkles } from '../ui'
import { HomeMixRow } from './HomeMixRow'
import { SectionHeader } from './SectionHeader'
import { playMix } from './playMix'

/** "For you this week": new songs from the artists this user plays most, rebuilt every Monday. */
export function HomeForYou() {
  const { status, tracks, rebuild } = useWeeklyMix()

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
        action={status === 'ready' ? { label: 'Play mix', onClick: () => playMix(tracks, 0), icon: <Play className="w-4 h-4 fill-current" /> } : undefined}
      />

      {status === 'empty' ? (
        <p className="text-sm text-[var(--text-secondary)]">Play 3 songs to unlock your weekly mix</p>
      ) : (
        <HomeMixRow
          status={status}
          tracks={tracks}
          offlineText="You are offline. Your mix is built when the connection is back."
          errorText="The mix could not be built: the song servers did not answer. Try again in a moment."
          onRetry={rebuild}
        />
      )}
    </section>
  )
}
