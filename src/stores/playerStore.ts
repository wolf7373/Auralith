import { create } from 'zustand'
import type { Track } from '../types'
import { playbackManager } from '../adapters'

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'

interface PlayerState {
  currentTrack: Track | null
  status: PlaybackStatus
  isPlaying: boolean
  errorMessage: string | null
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean

  // Store state setters (called by adapter manager / internal events)
  setCurrentTrack: (track: Track | null) => void
  setStatus: (status: PlaybackStatus) => void
  setIsPlaying: (isPlaying: boolean) => void
  setErrorMessage: (errorMessage: string | null) => void
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  setIsMuted: (isMuted: boolean) => void
  updateTrackMeta: (id: string, meta: { title?: string; artist?: string }) => void

  // Playback control actions delegated to PlaybackAdapterManager
  playTrack: (track: Track) => Promise<void>
  play: () => Promise<void>
  pause: () => void
  seek: (seconds: number) => void
  toggleMute: () => void
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  status: 'idle',
  isPlaying: false,
  errorMessage: null,
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,

  setCurrentTrack: (currentTrack) => set({ currentTrack }),
  setStatus: (status) => set({ status }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume))
    set({ volume: clamped })
    playbackManager.setVolume(clamped)
  },
  setIsMuted: (isMuted) => {
    set({ isMuted })
    playbackManager.setMuted(isMuted)
  },
  updateTrackMeta: (id, meta) => {
    const current = get().currentTrack
    if (current && current.id === id) {
      set({
        currentTrack: {
          ...current,
          ...(meta.title ? { title: meta.title } : {}),
          ...(meta.artist ? { artist: meta.artist } : {}),
        },
      })
    }
  },

  playTrack: async (track: Track) => {
    await playbackManager.playTrack(track)
  },

  play: async () => {
    await playbackManager.play()
  },

  pause: () => {
    playbackManager.pause()
    set({ isPlaying: false, status: 'paused' })
  },

  seek: (seconds: number) => {
    playbackManager.seek(seconds)
    set({ currentTime: seconds })
  },

  toggleMute: () => {
    const nextMuted = !get().isMuted
    get().setIsMuted(nextMuted)
  },
}))
