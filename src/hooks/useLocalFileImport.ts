import { useState } from 'react'
import { saveVaultAudio, listVaultMetadata } from '../services/vault/vaultDb'
import { parseAudioFileName, extractAudioDuration } from '../services/vault/audioMetadata'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import type { Track } from '../types'

/** Saves a picked audio file to the vault, refreshes the vault list and plays it. */
export function useLocalFileImport() {
  const [error, setError] = useState<string | null>(null)

  const importFile = async (file: File | undefined) => {
    setError(null)
    if (!file) return

    const parsed = parseAudioFileName(file.name)
    const duration = await extractAudioDuration(file)
    const res = await saveVaultAudio(file, {
      name: file.name,
      size: file.size,
      mime: file.type,
      duration,
      title: parsed.title,
      artist: parsed.artist,
      lastModified: file.lastModified,
    })

    const list = await listVaultMetadata()
    useLibraryStore.getState().setLocalVaultMeta(list)

    const track: Track = {
      id: `local:${res.item?.id || file.name}`,
      title: parsed.title,
      artist: parsed.artist,
      duration,
      sourceType: 'local',
      localFile: file,
      localFileId: res.item?.id,
      createdAt: Date.now(),
    }

    usePlayerStore.getState().playTrack(track).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : String(err))
    })
  }

  return { importFile, error }
}
