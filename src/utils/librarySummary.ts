import type { VaultAudioMetadata } from '../services/vault/vaultDb'
import type { HistoryItem } from '../stores/libraryTypes'
import { localFormat } from './trackBadge'

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB'
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  return `${(mb / 1024).toFixed(2)} GB`
}

/** Count, total size and the most common real file format of the files saved on this device. */
export function vaultSummary(vault: VaultAudioMetadata[]): { count: number; bytes: number; topFormat: string | null } {
  const formats = new Map<string, number>()
  let bytes = 0
  for (const meta of vault) {
    bytes += meta.size || 0
    const format = localFormat(meta)
    if (format) formats.set(format, (formats.get(format) ?? 0) + 1)
  }
  let topFormat: string | null = null
  let best = 0
  for (const [format, n] of formats) {
    if (n > best) {
      best = n
      topFormat = format
    }
  }
  return { count: vault.length, bytes, topFormat }
}

export function timeAgo(timestamp: number, now = Date.now()): string {
  const s = Math.floor((now - timestamp) / 1000)
  if (s < 60) return 'Just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export type HistoryGroupId = 'today' | 'yesterday' | 'earlier'

export interface HistoryGroup {
  id: HistoryGroupId
  items: HistoryItem[]
}

/** Splits history (newest first) into Today / Yesterday / Earlier by the device's own calendar day. Empty groups are left out. */
export function groupHistoryByDay(items: HistoryItem[], now = Date.now()): HistoryGroup[] {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const groups: Record<HistoryGroupId, HistoryItem[]> = { today: [], yesterday: [], earlier: [] }
  for (const item of items) {
    if (item.playedAt >= today.getTime()) groups.today.push(item)
    else if (item.playedAt >= yesterday.getTime()) groups.yesterday.push(item)
    else groups.earlier.push(item)
  }
  return (['today', 'yesterday', 'earlier'] as const).filter((id) => groups[id].length > 0).map((id) => ({ id, items: groups[id] }))
}
