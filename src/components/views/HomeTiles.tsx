import { useLibraryStore } from '../../stores/libraryStore'
import { navigateTo } from '../../utils/hashRouter'
import { Heart, Clock, HardDrive, HoverLift, PressScale } from '../ui'

interface HomeTilesProps {
  onTileClick?: (tileId: string) => void
}

export function HomeTiles({ onTileClick }: HomeTilesProps) {
  const allLiked = useLibraryStore((s) => s.likedTracks)
  const likedTracks = allLiked.filter((t) => !t.deletedAt)
  const history = useLibraryStore((s) => s.history)
  const localVaultMeta = useLibraryStore((s) => s.localVaultMeta)

  const handleTile = (id: string) => {
    if (onTileClick) {
      onTileClick(id)
      return
    }
    if (id === 'liked') navigateTo('library', { libraryTab: 'liked' })
    else if (id === 'recent') navigateTo('library', { libraryTab: 'history' })
    else if (id === 'local') navigateTo('library', { libraryTab: 'local' })
  }

  const tiles = [
    {
      id: 'liked',
      title: 'Liked songs',
      subtitle: `${likedTracks.length} ${likedTracks.length === 1 ? 'song' : 'songs'}`,
      icon: Heart,
      iconColor: 'text-[var(--color-primary)]',
      bgColor: 'bg-[var(--accent-glow-subtle)]',
    },
    {
      id: 'recent',
      title: 'Recently played',
      subtitle: `${history.length} played`,
      icon: Clock,
      iconColor: 'text-[var(--accent-primary)]',
      bgColor: 'bg-[var(--accent-glow-subtle)]',
    },
    {
      id: 'local',
      title: 'Local files',
      subtitle: `${localVaultMeta.length} ${localVaultMeta.length === 1 ? 'file' : 'files'}`,
      icon: HardDrive,
      iconColor: 'text-[var(--success)]',
      bgColor: 'bg-[var(--accent-glow-subtle)]',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {tiles.map((tile) => {
        const Icon = tile.icon
        return (
          <HoverLift key={tile.id}>
            <PressScale>
              <div
                onClick={() => handleTile(tile.id)}
                className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center gap-3.5 cursor-pointer hover:border-[var(--color-primary)]/40 transition-colors select-none"
              >
                <div className={`w-11 h-11 rounded-xl ${tile.bgColor} border border-[var(--border-subtle)] flex items-center justify-center ${tile.iconColor} flex-shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {tile.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {tile.subtitle}
                  </p>
                </div>
              </div>
            </PressScale>
          </HoverLift>
        )
      })}
    </div>
  )
}
