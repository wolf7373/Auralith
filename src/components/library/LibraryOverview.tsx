import { useState } from 'react'
import type { LibraryTab } from '../../stores/uiStore'
import { useLibraryStore } from '../../stores/libraryStore'
import { ChevronRight } from '../ui'
import { SectionHeader } from '../views/SectionHeader'
import { PlaylistGallery } from './PlaylistGallery'
import { LibraryStacks } from './LibraryStacks'
import { HistoryList } from './HistoryList'
import { CreatePlaylistModal } from './CreatePlaylistModal'

/** Library "All": playlists on the curved wall, Liked songs and Local files as swipeable piles, the latest plays. */
export function LibraryOverview({ onShow }: { onShow: (tab: LibraryTab) => void }) {
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const historyCount = useLibraryStore((s) => s.history.length)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const seeAll = (tab: LibraryTab) => ({ label: 'See all', onClick: () => onShow(tab), icon: <ChevronRight className="w-4 h-4" /> })

  return (
    <div className="space-y-8">
      <section aria-label="Playlists" className="space-y-1">
        <SectionHeader
          title="Playlists"
          hindi="प्लेलिस्ट"
          chip={`${playlists.length} total`}
          action={playlists.length > 0 ? seeAll('playlists') : undefined}
        />
        <PlaylistGallery playlists={playlists} onCreate={() => setIsCreateOpen(true)} onSeeAll={() => onShow('playlists')} />
      </section>

      <LibraryStacks onShow={onShow} />

      <section aria-label="Listening history" className="space-y-3">
        <SectionHeader title="Listening history" hindi="इतिहास" action={historyCount > 5 ? seeAll('history') : undefined} />
        <HistoryList limit={5} />
      </section>

      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  )
}
