import { useState } from 'react'
import type { LibraryTab } from '../../stores/uiStore'
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { vaultMetaToTrack } from '../../stores/libraryTypes'
import { ChevronRight, FileAudio } from '../ui'
import { SectionHeader } from '../views/SectionHeader'
import { LocalFileRow } from './LocalFileRow'
import { AddToPlaylistModal } from './AddToPlaylistModal'

const PREVIEW = 3

/** Library overview: the newest saved files, with "See all" to the full Local list. */
export function LocalFilesPreview({ onShow }: { onShow: (tab: LibraryTab) => void }) {
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = useQueueStore((s) => s.addToQueue)
  const [playlistTrack, setPlaylistTrack] = useState<Track | null>(null)

  return (
    <section aria-label="Local audio files" className="space-y-3">
      <SectionHeader
        title="Local audio files"
        hindi="स्थानीय संगीत"
        chip={vault.length > 0 ? `${vault.length} ${vault.length === 1 ? 'file' : 'files'}` : undefined}
        action={
          vault.length > PREVIEW
            ? { label: 'See all', onClick: () => onShow('local'), icon: <ChevronRight className="w-4 h-4" /> }
            : undefined
        }
      />
      {vault.length === 0 ? (
        <button
          type="button"
          onClick={() => onShow('local')}
          className="w-full p-4 md:p-5 rounded-3xl bg-[var(--bg-low)] hover:bg-[var(--bg-surface)] flex items-center gap-4 text-left cursor-pointer transition-colors"
        >
          <span className="w-12 h-12 shrink-0 rounded-2xl bg-[var(--bg-highest)] text-[var(--accent-secondary)] flex items-center justify-center">
            <FileAudio className="w-5 h-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--text-primary)]">Add your own files</span>
            <span className="block text-xs text-[var(--text-secondary)]">MP3, FLAC, WAV or M4A. They stay on this device and play without internet.</span>
          </span>
        </button>
      ) : (
        <div className="space-y-2">
          {[...vault].sort((a, b) => b.addedAt - a.addedAt).slice(0, PREVIEW).map((meta) => (
            <LocalFileRow
              key={meta.id}
              meta={meta}
              isActive={`local:${meta.id}` === currentId}
              onPlay={() => void playTrack(vaultMetaToTrack(meta))}
              onAddToQueue={() => addToQueue(vaultMetaToTrack(meta))}
              onAddToPlaylist={() => setPlaylistTrack(vaultMetaToTrack(meta))}
            />
          ))}
        </div>
      )}
      {playlistTrack && <AddToPlaylistModal open track={playlistTrack} onClose={() => setPlaylistTrack(null)} />}
    </section>
  )
}
