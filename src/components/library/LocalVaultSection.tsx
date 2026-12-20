import { useState, useEffect, useRef, useCallback } from 'react'
import { Plus, FileAudio, Toast } from '../ui'
import { VaultStorageMeter } from './VaultStorageMeter'
import { LocalFileRow } from './LocalFileRow'
import { AddToPlaylistModal } from './AddToPlaylistModal'
import { SectionHeader } from '../views/SectionHeader'
import { VirtualRows } from '../views/VirtualRows'
import { saveVaultAudio, deleteVaultAudio, listVaultMetadata, type VaultAudioMetadata } from '../../services/vault/vaultDb'
import { parseAudioFileName, extractAudioDuration } from '../../services/vault/audioMetadata'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { vaultMetaToTrack } from '../../stores/libraryTypes'
import type { Track } from '../../types'

/** Every file saved on this device: storage meter, a glass drop zone to add more, then the virtualised list. */
export function LocalVaultSection() {
  const [items, setItems] = useState<VaultAudioMetadata[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [playlistTrack, setPlaylistTrack] = useState<Track | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const setLocalVaultMeta = useLibraryStore((s) => s.setLocalVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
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

    if (skippedCount > 0) Toast.info(`${skippedCount} ${skippedCount === 1 ? 'file' : 'files'} already added`)
    if (addedCount > 0) Toast.success(`Added ${addedCount} audio ${addedCount === 1 ? 'file' : 'files'} to My files`)
    await reloadItems()
  }

  const handleDelete = async (id: string, name: string) => {
    await deleteVaultAudio(id)
    Toast.info(`Deleted ${name}`)
    await reloadItems()
  }

  return (
    <section aria-label="Local audio files" className="space-y-4">
      <SectionHeader
        title="Local audio files"
        hindi="स्थानीय संगीत"
        chip={items.length > 0 ? `${items.length} ${items.length === 1 ? 'file' : 'files'}` : undefined}
      />
      <VaultStorageMeter refreshTrigger={refreshTrigger} />

      {/* Drag & drop or pick files */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); void handleProcessFiles(e.dataTransfer.files) }}
        className={`p-5 rounded-[26px] border-2 border-dashed flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left transition-colors ${
          isDragging ? 'border-[var(--aura-1)] bg-[var(--color-primary-tint)]' : 'border-[var(--border-hover)] bg-[var(--bg-glass)]'
        }`}
      >
        <span className="w-12 h-12 shrink-0 rounded-2xl bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)] flex items-center justify-center">
          <FileAudio className="w-5 h-5" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-[var(--text-primary)]">Add songs from this device</span>
          <span className="block text-xs text-[var(--text-secondary)]">Drop audio files here or pick them to play offline.</span>
        </span>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.wav,.m4a,.flac"
          onChange={(e) => e.target.files && void handleProcessFiles(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 min-h-[44px] px-5 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_26px_-6px_var(--aura-1)] text-sm font-semibold inline-flex items-center gap-2 hover:scale-[1.03] active:scale-95 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add audio files
        </button>
      </div>

      {items.length === 0 ? (
        <p className="p-6 rounded-[24px] glass text-center text-sm text-[var(--text-secondary)]">No files yet. Added files show up here.</p>
      ) : (
        <VirtualRows
          items={items}
          keyOf={(meta) => meta.id}
          renderRow={(meta) => (
            <LocalFileRow
              meta={meta}
              isActive={`local:${meta.id}` === currentId}
              onPlay={() => void playTrack(vaultMetaToTrack(meta))}
              onAddToQueue={() => addToQueue(vaultMetaToTrack(meta))}
              onAddToPlaylist={() => setPlaylistTrack(vaultMetaToTrack(meta))}
              onDelete={() => void handleDelete(meta.id, meta.title)}
            />
          )}
        />
      )}

      <AddToPlaylistModal open={!!playlistTrack} track={playlistTrack} onClose={() => setPlaylistTrack(null)} />
    </section>
  )
}
