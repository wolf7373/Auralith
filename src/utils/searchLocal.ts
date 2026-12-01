import type { Track } from '../types'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'

const normalize = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')

/**
 * Saved local files that match a query by title, artist or file name. Every word of the query has to appear
 * (any order, case and accents ignored). An empty query returns all files in their saved order.
 */
export function searchLocalTracks(query: string, tracks: Track[], vault: VaultAudioMetadata[]): Track[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return tracks
  const fileNames = new Map(vault.map((m) => [`local:${m.id}`, m.name]))
  return tracks.filter((t) => {
    const haystack = normalize(`${t.title} ${t.artist} ${fileNames.get(t.id) ?? ''}`)
    return words.every((w) => haystack.includes(w))
  })
}
