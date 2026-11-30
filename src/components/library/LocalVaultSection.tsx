import { useState, useEffect, useRef, useCallback } from 'react'
import { Plus, FileAudio, PressScale, Toast } from '../ui'
import { VaultStorageMeter } from './VaultStorageMeter'
import { VaultTrackRow } from './VaultTrackRow'
import { AddToPlaylistModal } from './AddToPlaylistModal'
import {
  saveVaultAudio,
  deleteVaultAudio,
  listVaultMetadata,
  type VaultAudioMetadata,
} from '../../services/vault/vaultDb'
import { parseAudioFileName, extractAudioDuration } from '../../services/vault/audioMetadata'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { vaultMetaToTrack } from '../../stores/libraryTypes'
import type { Track } from '../../types'

export function LocalVaultSection() {
  const [items, setItems] = useState<VaultAudioMetadata[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [playlistTrack, setPlaylistTrack] = useState<Track | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const setLocalVaultMeta = useLibraryStore((s) => s.setLocalVaultMeta)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  const reloadItems = useCallback(async () => {
    const list = await listVaultMetadata()
    setItems(list)
    setLocalVaultMeta(list)
    setRefreshTrigger((prev) => prev + 1)
  }, [setLocalVaultMeta])

  useEffect(() => {
    void reloadItems()
  }, [reloadItems])

  const handleProcessFiles = async (fileList: FileList | File[]) => {
    let addedCount = 0
    let skippedCount = 0

    for (const file of Array.from(fileList)) {
      const parsed = parseAudioFileName(file.name)
      const duration = await extractAudioDuration(file)
      const res = await saveVaultAudio(file, {
        name: file.name,
        size: file.size,
        mime: file.type || 'audio/mpeg',
        duration,
        title: parsed.title,
        artist: parsed.artist,
        lastModified: file.lastModified,
      })

      if (res.skipped) skippedCount++
      else if (res.success) addedCount++
      else if (res.error) Toast.error(res.error)
    }

    if (skippedCount > 0) Toast.info(`${skippedCount} file(s) already added`)
    if (addedCount > 0) Toast.success(`Added ${addedCount} audio file(s) to vault`)
    await reloadItems()
  }

  const handleDelete = async (id: string, name: string) => {
    await deleteVaultAudio(id)
    Toast.info(`Deleted ${name}`)
    await reloadItems()
  }

  return (
    <div className="space-y-4">
      <VaultStorageMeter refreshTrigger={refreshTrigger} />

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); void handleProcessFiles(e.dataTransfer.files) }}
        className={`p-6 rounded-2xl border-2 border-dashed text-center transition-colors ${
          isDragging ? 'border-[var(--color-primary)] bg-[var(--accent-glow-subtle)]' : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
        }`}
      >
        <FileAudio className="w-8 h-8 mx-auto text-[var(--color-primary)] opacity-80 mb-2" />
        <h3 className="text-xs font-semibold text-[var(--text-primary)]">Drag & drop your audio files here</h3>
        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">MP3, WAV, M4A, FLAC supported</p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.wav,.m4a,.flac"
          onChange={(e) => e.target.files && void handleProcessFiles(e.target.files)}
          className="hidden"
        />
        <PressScale>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--on-accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add audio files</span>
          </button>
        </PressScale>
      </div>

      {/* Vault Files List */}
      <div className="space-y-1">
        {items.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] italic">
            No files in your vault. Add files above for instant offline playback!
          </div>
        ) : (
          items.map((meta, idx) => (
            <VaultTrackRow
              key={meta.id}
              meta={meta}
              track={vaultMetaToTrack(meta)}
              index={idx}
              onPlay={() => void playTrack(vaultMetaToTrack(meta))}
              onAddToQueue={() => addToQueue(vaultMetaToTrack(meta))}
              onAddToPlaylist={() => setPlaylistTrack(vaultMetaToTrack(meta))}
              onDelete={() => void handleDelete(meta.id, meta.title)}
            />
          ))
        )}
      </div>

      <AddToPlaylistModal open={!!playlistTrack} track={playlistTrack} onClose={() => setPlaylistTrack(null)} />
    </div>
  )
}
