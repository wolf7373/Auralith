import { create } from 'zustand'
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware'
import type { Track } from '../types'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'
import {
  type TrackSnapshot,
  type Playlist,
  type HistoryItem,
  toTrackSnapshot,
  vaultMetaToTrack,
} from './libraryTypes'

let lastPersistFailed = false
export const didLastPersistFail = (): boolean => lastPersistFailed

const safeLocalStorage: StateStorage = {
  getItem: (key: string): string | null => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(key) : null
    } catch {
      return null
    }
  },
  setItem: (key: string, value: string): void => {
    lastPersistFailed = false
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, value)
      }
    } catch (err) {
      lastPersistFailed = true
      const isQuota =
        err instanceof Error &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          /quota/i.test(err.message))
      if (isQuota) {
        void import('../components/ui/toastService').then(({ toast }) => {
          toast.error("Couldn't save. Try removing an old playlist.")
        })
      }
    }
  },
  removeItem: (key: string): void => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(key)
      }
    } catch {
      // Safe ignore
    }
  },
}

export interface LibraryState {
  playlists: Playlist[]
  likedTracks: TrackSnapshot[]
  history: HistoryItem[]
  playCounts: Record<string, number>
  localVaultMeta: VaultAudioMetadata[]

  // Compatibility getters/setters
  likedTrackIds: string[]
  localTracks: Track[]
  setPlaylists: (playlists: Playlist[]) => void
  setLikedTrackIds: (ids: string[]) => void
  setLocalTracks: (tracks: Track[]) => void

  // Core Phase 6 Actions
  isLiked: (trackId: string) => boolean
  toggleLike: (track: Track | TrackSnapshot) => boolean
  createPlaylist: (name: string, description?: string) => Playlist
  renamePlaylist: (id: string, name: string) => void
  deletePlaylist: (id: string) => void
  addTrackToPlaylist: (
    playlistId: string,
    track: Track | TrackSnapshot
  ) => { success: boolean; duplicate?: boolean }
  addTracksToPlaylist: (
    playlistId: string,
    tracks: Array<Track | TrackSnapshot>
  ) => { addedCount: number; addedIds: string[]; persistFailed?: boolean }
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void
  removeTracksFromPlaylist: (playlistId: string, trackIds: string[]) => void
  updateLibraryTrackThumbnails: (thumbs: Record<string, string>) => void
  reorderPlaylistTracks: (playlistId: string, fromIndex: number, toIndex: number) => void
  addToHistory: (track: Track | TrackSnapshot) => void
  incrementPlayCount: (trackId: string) => void
  setLocalVaultMeta: (metaList: VaultAudioMetadata[]) => void
  exportLibraryJson: () => string
  importLibraryJson: (jsonStr: string) => {
    success: boolean
    error?: string
    mergedPlaylists: number
    mergedLikes: number
  }
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      playlists: [],
      likedTracks: [],
      history: [],
      playCounts: {},
      localVaultMeta: [],

      // Compatibility properties
      likedTrackIds: [],
      localTracks: [],
      setPlaylists: (playlists) => set({ playlists }),
      setLikedTrackIds: (ids) =>
        set((state) => ({
          likedTrackIds: ids,
          likedTracks: ids.map(
            (id) =>
              state.likedTracks.find((t) => t.id === id) || {
                id,
                title: id,
                artist: 'Unknown Artist',
                duration: 0,
                source: 'youtube',
                createdAt: Date.now(),
                updatedAt: Date.now(),
              }
          ),
        })),
      setLocalTracks: (localTracks) => set({ localTracks }),

      isLiked: (trackId: string) => {
        return get().likedTracks.some((t) => t.id === trackId && !t.deletedAt)
      },

      toggleLike: (track: Track | TrackSnapshot) => {
        const snap = toTrackSnapshot(track)
        const state = get()
        const existingIdx = state.likedTracks.findIndex((t) => t.id === snap.id)
        let isNowLiked = false

        let nextLiked: TrackSnapshot[]
        if (existingIdx >= 0 && state.likedTracks[existingIdx]) {
          const current = state.likedTracks[existingIdx]!
          if (current.deletedAt) {
            // Un-tombstone (re-like)
            nextLiked = [...state.likedTracks]
            nextLiked[existingIdx] = { ...current, deletedAt: undefined, updatedAt: Date.now() }
            isNowLiked = true
          } else {
            // Unlike: set tombstone for Phase 7 sync
            nextLiked = [...state.likedTracks]
            nextLiked[existingIdx] = { ...current, deletedAt: Date.now(), updatedAt: Date.now() }
            isNowLiked = false
          }
        } else {
          nextLiked = [snap, ...state.likedTracks]
          isNowLiked = true
        }

        const activeIds = nextLiked.filter((t) => !t.deletedAt).map((t) => t.id)
        set({ likedTracks: nextLiked, likedTrackIds: activeIds })
        return isNowLiked
      },

      createPlaylist: (name: string, description?: string) => {
        const now = Date.now()
        const id = `pl_${now}_${Math.random().toString(36).slice(2, 7)}`
        const newPl: Playlist = {
          id,
          name: name.trim() || 'Untitled Playlist',
          description,
          trackIds: [],
          tracks: [],
          createdAt: now,
          updatedAt: now,
        }
        set((state) => ({ playlists: [...state.playlists, newPl] }))
        return newPl
      },

      renamePlaylist: (id: string, name: string) => {
        const trimmed = name.trim()
        if (!trimmed) return
        set((state) => ({
          playlists: state.playlists.map((pl) =>
            pl.id === id ? { ...pl, name: trimmed, updatedAt: Date.now() } : pl
          ),
        }))
      },

      deletePlaylist: (id: string) => {
        const now = Date.now()
        set((state) => ({
          playlists: state.playlists.map((pl) =>
            pl.id === id ? { ...pl, deletedAt: now, updatedAt: now } : pl
          ),
        }))
      },

      addTrackToPlaylist: (playlistId: string, track: Track | TrackSnapshot) => {
        const state = get()
        const pl = state.playlists.find((p) => p.id === playlistId && !p.deletedAt)
        if (!pl) return { success: false, error: 'Playlist not found' }

        if (pl.trackIds.includes(track.id)) {
          return { success: false, duplicate: true }
        }

        const snap = toTrackSnapshot(track)
        const updatedTrackIds = [...pl.trackIds, track.id]
        const updatedTracks = [...(pl.tracks || []), snap]

        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === playlistId
              ? { ...p, trackIds: updatedTrackIds, tracks: updatedTracks, updatedAt: Date.now() }
              : p
          ),
        }))
        return { success: true }
      },

      addTracksToPlaylist: (playlistId: string, tracks: Array<Track | TrackSnapshot>) => {
        const pl = get().playlists.find((p) => p.id === playlistId && !p.deletedAt)
        if (!pl || tracks.length === 0) return { addedCount: 0, addedIds: [] }
        const existing = new Set(pl.trackIds)
        const addedIds: string[] = []
        const addedSnaps: TrackSnapshot[] = []
        for (const t of tracks) {
          if (existing.has(t.id)) continue
          existing.add(t.id)
          addedIds.push(t.id)
          addedSnaps.push(toTrackSnapshot(t))
        }
        if (addedIds.length === 0) return { addedCount: 0, addedIds: [] }
        const prevPlaylists = get().playlists
        const now = Date.now()
        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === playlistId
              ? { ...p, trackIds: [...p.trackIds, ...addedIds], tracks: [...(p.tracks || []), ...addedSnaps], updatedAt: now }
              : p
          ),
        }))
        if (lastPersistFailed) {
          set({ playlists: prevPlaylists })
          return { addedCount: 0, addedIds: [], persistFailed: true }
        }
        return { addedCount: addedIds.length, addedIds }
      },

      removeTrackFromPlaylist: (playlistId: string, trackId: string) => {
        set((state) => ({
          playlists: state.playlists.map((pl) => {
            if (pl.id !== playlistId) return pl
            return {
              ...pl,
              trackIds: pl.trackIds.filter((id) => id !== trackId),
              tracks: (pl.tracks || []).filter((t) => t.id !== trackId),
              updatedAt: Date.now(),
            }
          }),
        }))
      },

      removeTracksFromPlaylist: (playlistId: string, trackIds: string[]) => {
        if (trackIds.length === 0) return
        const toRemove = new Set(trackIds)
        const now = Date.now()
        set((state) => ({
          playlists: state.playlists.map((pl) =>
            pl.id !== playlistId
              ? pl
              : {
                  ...pl,
                  trackIds: pl.trackIds.filter((id) => !toRemove.has(id)),
                  tracks: (pl.tracks || []).filter((t) => !toRemove.has(t.id)),
                  updatedAt: now,
                }
          ),
        }))
      },

      updateLibraryTrackThumbnails: (thumbs: Record<string, string>) => {
        const lookup = (id: string): string | undefined => {
          const rawId = id.replace(/^spotify:/, '')
          const url = thumbs[id] || thumbs[rawId] || thumbs[`spotify:${rawId}`]
          return url && !url.includes('mosaic.scdn.co') ? url : undefined
        }
        set((state) => {
          let changed = false
          const now = Date.now()
          const patchList = (list?: TrackSnapshot[]) => {
            if (!list) return list
            let listChanged = false
            const next = list.map((t) => {
              const url = lookup(t.id)
              if (!url || url === t.thumbnail) return t
              listChanged = true
              return { ...t, thumbnail: url, updatedAt: now }
            })
            if (listChanged) changed = true
            return listChanged ? next : list
          }
          const nextPlaylists = state.playlists.map((pl) => {
            const nextTracks = patchList(pl.tracks)
            return nextTracks === pl.tracks ? pl : { ...pl, tracks: nextTracks, updatedAt: now }
          })
          const nextLiked = patchList(state.likedTracks) || state.likedTracks
          return changed ? { playlists: nextPlaylists, likedTracks: nextLiked } : state
        })
      },

      reorderPlaylistTracks: (playlistId: string, fromIndex: number, toIndex: number) => {
        set((state) => ({
          playlists: state.playlists.map((pl) => {
            if (pl.id !== playlistId) return pl
            const newTrackIds = [...pl.trackIds]
            const [movedId] = newTrackIds.splice(fromIndex, 1)
            if (movedId !== undefined) {
              newTrackIds.splice(toIndex, 0, movedId)
            }

            const newTracks = pl.tracks ? [...pl.tracks] : []
            if (newTracks.length === pl.trackIds.length) {
              const [movedTrack] = newTracks.splice(fromIndex, 1)
              if (movedTrack !== undefined) {
                newTracks.splice(toIndex, 0, movedTrack)
              }
            }

            return { ...pl, trackIds: newTrackIds, tracks: newTracks, updatedAt: Date.now() }
          }),
        }))
      },

      addToHistory: (track: Track | TrackSnapshot) => {
        const snap = toTrackSnapshot(track)
        const now = Date.now()
        set((state) => {
          const filtered = state.history.filter((h) => h.track.id !== snap.id)
          const next = [{ track: snap, playedAt: now }, ...filtered].slice(0, 100)
          return { history: next }
        })
      },

      incrementPlayCount: (trackId: string) => {
        set((state) => {
          const current = state.playCounts[trackId] || 0
          return { playCounts: { ...state.playCounts, [trackId]: current + 1 } }
        })
      },

      setLocalVaultMeta: (metaList: VaultAudioMetadata[]) => {
        const tracks = metaList.map(vaultMetaToTrack)
        set({ localVaultMeta: metaList, localTracks: tracks })
      },

      exportLibraryJson: () => {
        const state = get()
        const payload = {
          version: 2,
          exportedAt: Date.now(),
          playlists: state.playlists,
          likedTracks: state.likedTracks,
          history: state.history,
          playCounts: state.playCounts,
          localVaultMeta: state.localVaultMeta,
          note: 'Audio file blobs stay in local IndexedDB vault and are not exported.',
        }
        return JSON.stringify(payload, null, 2)
      },

      importLibraryJson: (jsonStr: string) => {
        try {
          const data = JSON.parse(jsonStr)
          if (!data || typeof data !== 'object') {
            return { success: false, error: 'Invalid JSON file format', mergedPlaylists: 0, mergedLikes: 0 }
          }

          const current = get()
          let mergedPlaylistsCount = 0
          let mergedLikesCount = 0

          // Merge playlists by id (newer updatedAt wins)
          const playlistMap = new Map<string, Playlist>()
          for (const pl of current.playlists) {
            playlistMap.set(pl.id, pl)
          }
          if (Array.isArray(data.playlists)) {
            for (const incoming of data.playlists) {
              if (!incoming || !incoming.id || !incoming.name) continue
              const existing = playlistMap.get(incoming.id)
              if (!existing || (incoming.updatedAt || 0) > (existing.updatedAt || 0)) {
                playlistMap.set(incoming.id, incoming)
                mergedPlaylistsCount++
              }
            }
          }

          // Merge liked tracks by id (newer updatedAt wins)
          const likedMap = new Map<string, TrackSnapshot>()
          for (const track of current.likedTracks) {
            likedMap.set(track.id, track)
          }
          if (Array.isArray(data.likedTracks)) {
            for (const incoming of data.likedTracks) {
              if (!incoming || !incoming.id) continue
              const existing = likedMap.get(incoming.id)
              if (!existing || (incoming.updatedAt || 0) > (existing.updatedAt || 0)) {
                likedMap.set(incoming.id, incoming)
                mergedLikesCount++
              }
            }
          }

          const nextPlaylists = Array.from(playlistMap.values())
          const nextLiked = Array.from(likedMap.values())
          const activeIds = nextLiked.filter((t) => !t.deletedAt).map((t) => t.id)

          set({
            playlists: nextPlaylists,
            likedTracks: nextLiked,
            likedTrackIds: activeIds,
          })

          return {
            success: true,
            mergedPlaylists: mergedPlaylistsCount,
            mergedLikes: mergedLikesCount,
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Corrupted or unreadable JSON file'
          return { success: false, error: msg, mergedPlaylists: 0, mergedLikes: 0 }
        }
      },
    }),
    {
      name: 'again-gain-library-storage',
      version: 2,
      storage: createJSONStorage(() => safeLocalStorage),
      migrate: (persistedState: unknown, version: number) => {
        const state = (persistedState || {}) as Record<string, unknown>
        if (version < 2) {
          const likedIds = Array.isArray(state.likedTrackIds) ? (state.likedTrackIds as string[]) : []
          const migratedLikes: TrackSnapshot[] = likedIds.map((id) => ({
            id,
            title: id,
            artist: 'Unknown Artist',
            duration: 0,
            source: 'youtube',
            createdAt: Date.now(),
            updatedAt: Date.now(),
          }))
          return {
            ...state,
            likedTracks: migratedLikes,
            likedTrackIds: likedIds,
            playlists: Array.isArray(state.playlists) ? state.playlists : [],
            history: Array.isArray(state.history) ? state.history : [],
            playCounts: state.playCounts || {},
            localVaultMeta: [],
          }
        }
        return state
      },
    }
  )
)
