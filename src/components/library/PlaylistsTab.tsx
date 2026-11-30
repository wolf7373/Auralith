import { useState } from 'react'
import { useLibraryStore } from '../../stores/libraryStore'
import { navigateTo } from '../../utils/hashRouter'
import { Plus, Music, HoverLift, PressScale } from '../ui'
import { CreatePlaylistModal } from './CreatePlaylistModal'

export function PlaylistsTab() {
  const allPlaylists = useLibraryStore((s) => s.playlists)
  const playlists = allPlaylists.filter((p) => !p.deletedAt)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">Your Playlists</h2>
          <p className="text-xs text-[var(--text-secondary)]">Create and organize your collections</p>
        </div>
        <PressScale>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:brightness-110 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New playlist</span>
          </button>
        </PressScale>
      </div>

      {playlists.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center space-y-2">
          <p className="text-xs font-semibold text-[var(--text-primary)]">No playlists created yet</p>
          <p className="text-[11px] text-[var(--text-muted)] max-w-sm mx-auto">
            Build custom playlists with YouTube tracks and your local audio files.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {playlists.map((pl) => (
            <HoverLift key={pl.id}>
              <div
                onClick={() => navigateTo('playlist', { playlistId: pl.id })}
                className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/40 cursor-pointer select-none space-y-3 transition-colors"
              >
                <div className="w-full aspect-square rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--color-primary)]">
                  <Music className="w-8 h-8 opacity-70" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-[var(--text-primary)] truncate">{pl.name}</h3>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                  </p>
                </div>
              </div>
            </HoverLift>
          ))}
        </div>
      )}

      <CreatePlaylistModal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  )
}
