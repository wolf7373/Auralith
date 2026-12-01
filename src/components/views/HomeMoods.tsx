import { useMoodMix } from '../../hooks/useMoodMix'
import { MOODS, type MoodId } from '../../services/reco/moodMix'
import { Play, Radio } from '../ui'
import { FilterChips, type FilterChipOption } from './FilterChips'
import { HomeMixRow } from './HomeMixRow'
import { SectionHeader } from './SectionHeader'
import { playMix } from './playMix'

const CHIPS: FilterChipOption<MoodId>[] = MOODS.map(({ id, label }) => ({ id, label }))

/** Mood chips: pick a mood, get a short mix of it from the artists this user plays. Nothing loads until a pick. */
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
    <section className="space-y-3" aria-busy={status === 'loading'}>
      <SectionHeader
        title="Moods"
        hindi="मूड"
        icon={<Radio className="w-5 h-5 text-[var(--color-primary)]" />}
        subtitle={subtitle}
        action={status === 'ready' ? { label: 'Play all', onClick: () => playMix(tracks, 0), icon: <Play className="w-4 h-4 fill-current" /> } : undefined}
      />
      <FilterChips<MoodId> label="Moods" options={CHIPS} value={mood} onChange={select} />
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
