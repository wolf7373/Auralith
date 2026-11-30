import type { VaultAudioMetadata } from '../services/vault/vaultDb'

const FORMATS = ['FLAC', 'MP3', 'WAV', 'M4A', 'AAC', 'OGG', 'OPUS', 'WEBM']
const MIME_FORMATS: Record<string, string> = { MPEG: 'MP3', 'X-FLAC': 'FLAC', 'X-WAV': 'WAV', WAVE: 'WAV', MP4: 'M4A', 'X-M4A': 'M4A' }

/** File format of a saved local file, from its name or mime type. Null when unknown (no guessing). */
export function localFormat(meta?: Pick<VaultAudioMetadata, 'name' | 'mime'>): string | null {
  if (!meta) return null
  const ext = meta.name.split('.').pop()?.toUpperCase()
  if (ext && FORMATS.includes(ext)) return ext
  const sub = meta.mime.split('/')[1]?.toUpperCase()
  if (!sub) return null
  if (FORMATS.includes(sub)) return sub
  return MIME_FORMATS[sub] ?? null
}

interface BadgeTrack {
  id: string
  sourceType?: string
  source?: string
}

/** Real source label only: "YT" for YouTube, the file format (or "Local") for a saved file. */
export function trackBadge(track: BadgeTrack, vault: VaultAudioMetadata[]): string {
  const isLocal = track.sourceType === 'local' || track.source === 'local' || track.id.startsWith('local:')
  if (!isLocal) return 'YT'
  const meta = vault.find((m) => `local:${m.id}` === track.id)
  return localFormat(meta) ?? 'Local'
}

export function formatClock(seconds?: number): string {
  if (!seconds || seconds <= 0 || !Number.isFinite(seconds)) return '0:00'
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}
