import { create } from 'zustand'
import type { Playlist, Track } from '../types'

interface LibraryState {
  playlists: Playlist[]
  likedTrackIds: string[]
  localTracks: Track[]
  setPlaylists: (playlists: Playlist[]) => void
  setLikedTrackIds: (ids: string[]) => void
  setLocalTracks: (tracks: Track[]) => void
}

export const useLibraryStore = create<LibraryState>((set) => ({
  playlists: [],
  likedTrackIds: [],
  localTracks: [],
  setPlaylists: (playlists) => set({ playlists }),
  setLikedTrackIds: (likedTrackIds) => set({ likedTrackIds }),
  setLocalTracks: (localTracks) => set({ localTracks }),
}))

