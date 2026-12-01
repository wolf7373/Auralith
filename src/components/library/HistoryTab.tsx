import { useLibraryStore } from '../../stores/libraryStore'
import { SectionHeader } from '../views/SectionHeader'
import { HistoryList } from './HistoryList'

export function HistoryTab() {
  const count = useLibraryStore((s) => s.history.length)

  return (
    <section aria-label="Listening history" className="space-y-4">
      <SectionHeader title="Listening history" hindi="इतिहास" chip={count > 0 ? `${count} ${count === 1 ? 'play' : 'plays'}` : undefined} />
      <HistoryList />
    </section>
  )
}
