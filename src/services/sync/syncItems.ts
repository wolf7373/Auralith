/**
 * Library <-> sync items (pure functions, no I/O).
 * Items: 'playlist' (name, description), 'playlist_track' (one track in one playlist + position), 'liked' (one
 * liked song). Each item carries the time its content last changed on some device; the newer one wins per item, so
 * two devices adding different songs to one playlist both keep their songs. Deletes are tombstones.
 */
import type { Playlist, TrackSnapshot } from '../../stores/libraryTypes'

export type ItemKind = 'playlist' | 'playlist_track' | 'liked'

export interface SyncItem {
  kind: ItemKind
  item_id: string
  data: Record<string, unknown>
  deleted: boolean
  updated_at: number
}

export type ItemMap = Record<string, SyncItem> // key = `${kind}|${item_id}`

export const itemKey = (kind: ItemKind, id: string) => `${kind}|${id}`
const trackItemId = (playlistId: string, trackId: string) => `${playlistId}|${trackId}`

type SnapshotData = Omit<TrackSnapshot, 'updatedAt' | 'deletedAt'>
function snapshotData(t: TrackSnapshot): SnapshotData {
  const { updatedAt: _u, deletedAt: _d, ...rest } = t
  void _u
  void _d
  return rest
}

const fallbackSnapshot = (id: string): TrackSnapshot => ({
  id,
  title: id,
  artist: 'Unknown Artist',
  duration: 0,
  source: 'youtube',
  createdAt: 0,
  updatedAt: 0,
})

/** An item as the library has it now. `at` = when the library says it last changed (used only for an item this
 * device has never synced, e.g. on first join or rejoin, so an old local copy cannot beat the group's newer edits). */
type Draft = Omit<SyncItem, 'updated_at'> & { at: number }

/** The library as items. */
export function libraryToDrafts(playlists: Playlist[], likedTracks: TrackSnapshot[]): Record<string, Draft> {
  const out: Record<string, Draft> = {}
  for (const pl of playlists) {
    const data: Record<string, unknown> = { name: pl.name, createdAt: pl.createdAt }
    if (pl.description) data.description = pl.description
    const at = pl.deletedAt ?? pl.updatedAt ?? 0
    out[itemKey('playlist', pl.id)] = { kind: 'playlist', item_id: pl.id, data, deleted: !!pl.deletedAt, at }
    pl.trackIds.forEach((trackId, pos) => {
      const snap = pl.tracks?.find((t) => t.id === trackId) ?? fallbackSnapshot(trackId)
      const id = trackItemId(pl.id, trackId)
      out[itemKey('playlist_track', id)] = {
        kind: 'playlist_track',
        item_id: id,
        data: { ...snapshotData(snap), playlistId: pl.id, pos },
        deleted: false,
        at,
      }
    })
  }
  for (const t of likedTracks) {
    out[itemKey('liked', t.id)] = {
      kind: 'liked',
      item_id: t.id,
      data: { ...snapshotData(t) },
      deleted: !!t.deletedAt,
      at: t.deletedAt ?? t.updatedAt ?? 0,
    }
  }
  return out
}

/** JSON with sorted keys and no undefined values: Postgres jsonb reorders keys, so plain JSON.stringify would differ. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`
  if (v && typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>)
      .filter(([, x]) => x !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, x]) => `${JSON.stringify(k)}:${stableJson(x)}`).join(',')}}`
  }
  return JSON.stringify(v ?? null)
}

const same = (a: Omit<Draft, 'at'>, b: SyncItem) => a.deleted === b.deleted && stableJson(a.data) === stableJson(b.data)

/** Local changes since the item store was last updated. A changed item is stamped `now` (always above its previous
 * time); an item the store has never seen keeps the library's own time. Removed playlist tracks become tombstones,
 * but only while their playlist is still in the library (a track whose playlist row is missing is left alone). */
export function diffLocal(drafts: Record<string, Draft>, store: ItemMap, now: number): SyncItem[] {
  const changes: SyncItem[] = []
  for (const [key, { at, ...d }] of Object.entries(drafts)) {
    const prev = store[key]
    if (!prev) changes.push({ ...d, updated_at: Math.max(1, Math.min(at, now)) })
    else if (!same(d, prev)) changes.push({ ...d, updated_at: Math.max(now, prev.updated_at + 1) })
  }
  for (const [key, prev] of Object.entries(store)) {
    if (drafts[key] || prev.deleted) continue
    const playlistId = prev.kind === 'playlist_track' ? String(prev.data.playlistId) : null
    if (playlistId === null || drafts[itemKey('playlist', playlistId)]) {
      changes.push({ ...prev, deleted: true, updated_at: Math.max(now, prev.updated_at + 1) })
    }
  }
  return changes
}

/** Applies items that are newer than what the store has. Returns how many changed. */
export function applyNewer(store: ItemMap, items: SyncItem[]): number {
  let changed = 0
  for (const it of items) {
    const key = itemKey(it.kind, it.item_id)
    const prev = store[key]
    if (!prev || it.updated_at > prev.updated_at) {
      store[key] = { ...it, updated_at: Number(it.updated_at) }
      changed++
    }
  }
  return changed
}

/** The library the item store describes (inverse of libraryToDrafts). */
export function itemsToLibrary(store: ItemMap): { playlists: Playlist[]; likedTracks: TrackSnapshot[] } {
  const tracksByPlaylist = new Map<string, Array<{ pos: number; snap: TrackSnapshot }>>()
  const playlists: Playlist[] = []
  const likedTracks: TrackSnapshot[] = []

  for (const it of Object.values(store)) {
    if (it.kind !== 'playlist_track' || it.deleted) continue
    const { playlistId, pos, ...snap } = it.data as SnapshotData & { playlistId: string; pos: number }
    const list = tracksByPlaylist.get(playlistId) ?? []
    list.push({ pos, snap: { ...(snap as SnapshotData), updatedAt: it.updated_at } })
    tracksByPlaylist.set(playlistId, list)
  }
  for (const it of Object.values(store)) {
    if (it.kind === 'playlist') {
      const d = it.data as { name: string; description?: string; createdAt: number }
      const tracks = (tracksByPlaylist.get(it.item_id) ?? [])
        .sort((a, b) => a.pos - b.pos || a.snap.id.localeCompare(b.snap.id))
        .map((x) => x.snap)
      const pl: Playlist = {
        id: it.item_id,
        name: d.name,
        trackIds: tracks.map((t) => t.id),
        tracks,
        createdAt: d.createdAt,
        updatedAt: it.updated_at,
      }
      if (d.description) pl.description = d.description
      if (it.deleted) pl.deletedAt = it.updated_at
      playlists.push(pl)
    } else if (it.kind === 'liked') {
      const snap: TrackSnapshot = { ...(it.data as SnapshotData), updatedAt: it.updated_at }
      if (it.deleted) snap.deletedAt = it.updated_at
      likedTracks.push(snap)
    }
  }
  playlists.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
  likedTracks.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || a.id.localeCompare(b.id))
  return { playlists, likedTracks }
}
