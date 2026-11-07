import { useState } from 'react'
import { FileAudio, PressScale } from '../ui'
import { saveVaultAudio, listVaultMetadata } from '../../services/vault/vaultDb'
import { parseAudioFileName, extractAudioDuration } from '../../services/vault/audioMetadata'
import { useLibraryStore } from '../../stores/libraryStore'
import type { Track } from '../../types'

interface LocalAudioSectionProps {
  onPlayTrack: (track: Track) => Promise<void>
}

export function LocalAudioSection({ onPlayTrack }: LocalAudioSectionProps) {
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null)
    const file = e.target.files?.[0]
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

    onPlayTrack(track).catch((err) => {
      setError(err instanceof Error ? err.message : String(err))
    })
  }

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Local Audio Playback</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Play MP3, WAV, M4A, or FLAC files directly with background support
          </p>
        </div>
        <PressScale>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/50 text-xs font-medium text-[var(--text-primary)] cursor-pointer min-h-[44px] transition-colors">
            <FileAudio className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Choose Audio File</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </PressScale>
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </section>
  )
}

