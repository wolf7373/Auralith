import { useState } from 'react'
import { useLibraryStore } from '../../stores/libraryStore'
import { SectionHeader } from '../views/SectionHeader'
import { PlaylistCard, NewPlaylistCard } from './PlaylistCard'
import { CreatePlaylistModal } from './CreatePlaylistModal'

export function PlaylistsTab() {
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  return (
    <section aria-label="Playlists" className="space-y-4">
      <SectionHeader
        title="Playlists"
        hindi="प्लेलिस्ट"
        chip={`${playlists.length} total`}
        subtitle={playlists.length === 0 ? 'Mix YouTube songs and your own files in one list.' : undefined}
      />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {playlists.map((pl) => (
          <PlaylistCard key={pl.id} playlist={pl} />
        ))}
        <NewPlaylistCard onClick={() => setIsCreateOpen(true)} />
      </div>
      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </section>
  )
}
