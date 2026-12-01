import { useState } from 'react'
import { saveVaultAudio, listVaultMetadata } from '../services/vault/vaultDb'
import { parseAudioFileName, extractAudioDuration } from '../services/vault/audioMetadata'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import type { Track } from '../types'

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Saves a picked audio file to the vault, refreshes the vault list and plays it. A file saved before plays its saved copy. */
export function useLocalFileImport() {
  const [error, setError] = useState<string | null>(null)

  const importFile = async (file: File | undefined) => {
    setError(null)
    if (!file) return

    const parsed = parseAudioFileName(file.name)
    let duration = 0
    let savedId: string | undefined
    try {
      duration = await extractAudioDuration(file)
      const res = await saveVaultAudio(file, {
        name: file.name,
        size: file.size,
        mime: file.type,
        duration,
        title: parsed.title,
        artist: parsed.artist,
        lastModified: file.lastModified,
      })
      if (!res.success && !res.skipped) throw new Error(res.error || 'Could not save this file on the device')

      const list = await listVaultMetadata()
      useLibraryStore.getState().setLocalVaultMeta(list)
      // A duplicate is skipped by the vault: use the copy that is already saved.
      const dedupeKey = `${file.name}_${file.size}_${file.lastModified || 0}`
      savedId = res.item?.id ?? list.find((m) => m.dedupeKey === dedupeKey)?.id
    } catch (err: unknown) {
      setError(`Could not save "${file.name}": ${message(err)}`)
      return
    }

    const track: Track = {
      id: `local:${savedId ?? file.name}`,
      title: parsed.title,
      artist: parsed.artist,
      duration,
      sourceType: 'local',
      localFile: file,
      localFileId: savedId,
      createdAt: Date.now(),
    }

    usePlayerStore.getState().playTrack(track).catch((err: unknown) => setError(message(err)))
  }

  return { importFile, error }
}
