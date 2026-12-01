import { useState } from 'react'
import type { LibraryTab } from '../../stores/uiStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { ChevronRight } from '../ui'
import { SectionHeader } from '../views/SectionHeader'
import { LibraryTiles } from './LibraryTiles'
import { PlaylistCard, NewPlaylistCard } from './PlaylistCard'
import { LocalFilesPreview } from './LocalFilesPreview'
import { HistoryList } from './HistoryList'
import { CreatePlaylistModal } from './CreatePlaylistModal'

const ROW_CARD = 'snap-start shrink-0 w-40 md:w-44'

/** Library "All": Liked + Local tiles, a row of playlists, the newest saved files and the latest plays. */
export function LibraryOverview({ onShow }: { onShow: (tab: LibraryTab) => void }) {
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const historyCount = useLibraryStore((s) => s.history.length)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const seeAll = (tab: LibraryTab) => ({ label: 'See all', onClick: () => onShow(tab), icon: <ChevronRight className="w-4 h-4" /> })

  return (
    <div className="space-y-8">
      <LibraryTiles onShow={onShow} />

      <section aria-label="Playlists" className="space-y-3">
        <SectionHeader
          title="Playlists"
          hindi="प्लेलिस्ट"
          chip={`${playlists.length} total`}
          action={playlists.length > 0 ? seeAll('playlists') : undefined}
        />
        <div className="-mx-4 px-4 scroll-px-4 md:mx-0 md:px-0 md:scroll-px-0 flex gap-3 overflow-x-auto snap-x no-scrollbar pb-1">
          {playlists.map((pl) => (
            <PlaylistCard key={pl.id} playlist={pl} className={ROW_CARD} />
          ))}
          <NewPlaylistCard onClick={() => setIsCreateOpen(true)} className={ROW_CARD} />
        </div>
      </section>

      <LocalFilesPreview onShow={onShow} />

      <section aria-label="Listening history" className="space-y-3">
        <SectionHeader title="Listening history" hindi="इतिहास" action={historyCount > 5 ? seeAll('history') : undefined} />
        <HistoryList limit={5} />
      </section>

      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  )
}
