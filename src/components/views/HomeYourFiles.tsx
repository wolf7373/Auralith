import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { ChevronRight } from '../ui'
import { SectionHeader } from './SectionHeader'
import { HomeTrackCard } from './HomeTrackCard'
import { SHELF_ROW } from './homeShelf'
import { vaultMetaToTrack } from '../../stores/libraryTypes'
import { localFormat } from '../../utils/trackBadge'
import { navigateTo } from '../../utils/hashRouter'

const HOME_LIMIT = 12

/** Your saved local files, newest first, each with its real format. Hidden until there is a file. */
export function HomeYourFiles() {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const playTrack = usePlayerStore((s) => s.playTrack)
  if (vault.length === 0) return null

  const newest = [...vault].sort((a, b) => b.addedAt - a.addedAt).slice(0, HOME_LIMIT)
  const tracks = newest.map(vaultMetaToTrack)
  const playAt = (index: number) => {
    useQueueStore.getState().setQueue(tracks, index)
    const t = tracks[index]
    if (t) void playTrack(t)
  }

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Your files"
        hindi="आपकी फ़ाइलें"
        chip={`${vault.length} ${vault.length === 1 ? 'file' : 'files'}`}
        action={{ label: 'See all', onClick: () => navigateTo('library', { libraryTab: 'local' }), icon: <ChevronRight className="w-4 h-4" /> }}
      />
      <div className={SHELF_ROW}>
        {newest.map((meta, i) => (
          <HomeTrackCard key={meta.id} track={tracks[i]!} badge={localFormat(meta)} onPlay={() => playAt(i)} />
        ))}
      </div>
    </section>
  )
}
