import { useMoodMix } from '../../hooks/useMoodMix'
import { MOODS, type MoodId } from '../../services/reco/moodMix'
import { Play, Radio } from '../ui'
import { HomeMixRow } from './HomeMixRow'
import { SectionHeader } from './SectionHeader'
import { playMix } from './playMix'

/** Mood selector: pick a mood to load a tailored mix from your listening history. */
export function HomeMoods() {
  const { mood, status, tracks, select, retry } = useMoodMix()
  const label = MOODS.find((m) => m.id === mood)?.label

  const subtitle =
    status === 'ready' && label
      ? `${tracks.length} ${label.toLowerCase()} songs from artists you play`
      : status === 'loading'
      ? 'Finding songs…'
      : 'Pick a mood for a quick mix.'

  return (
    <section
      className="rounded-[28px] glass p-5 md:p-6 space-y-4"
      aria-busy={status === 'loading'}
    >
      <SectionHeader
        title="Moods"
        icon={<Radio className="w-5 h-5 text-[var(--color-primary)]" />}
        subtitle={subtitle}
        action={
          status === 'ready'
            ? { label: 'Play all', onClick: () => playMix(tracks, 0), icon: <Play className="w-4 h-4 fill-current" /> }
            : undefined
        }
      />

      <div role="group" aria-label="Moods" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
        {MOODS.map(({ id, label: itemLabel }) => {
          const active = mood === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => select(id as MoodId)}
              className={`min-h-[48px] px-4 py-2.5 rounded-2xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)] text-[var(--text-primary)] shadow-[0_0_20px_-6px_var(--aura-1)]'
                  : 'bg-[var(--bg-glass-strong)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full transition-colors ${
                  active ? 'bg-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)]' : 'bg-[var(--text-muted)]/50'
                }`}
              />
              <span>{itemLabel}</span>
            </button>
          )
        })}
      </div>

      <HomeMixRow
        status={status}
        tracks={tracks}
        offlineText="You are offline. The mix is built when the connection is back."
        errorText="This mix could not be built: the song servers did not answer, or no songs matched. Try again in a moment."
        onRetry={retry}
      />
    </section>
  )
}
