import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types'

export type RepeatMode = 'off' | 'all' | 'one'

interface QueueState {
  queue: Track[]
  currentIndex: number
  shuffle: boolean
  repeatMode: RepeatMode
  setQueue: (tracks: Track[], startIndex?: number) => void
  addToQueue: (track: Track) => void
  playNext: (track: Track) => void
  setUpcomingQueue: (tracks: Track[]) => void
  setCurrentIndex: (index: number) => void
  updateTrackMeta: (id: string, meta: { title?: string; artist?: string }) => void
  updateTrackDuration: (id: string, duration: number) => void
  next: () => Track | null
  clearQueue: () => void
}

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      queue: [],
      currentIndex: -1,
      shuffle: false,
      repeatMode: 'off',
      setQueue: (queue, startIndex = 0) =>
        set({
          queue,
          currentIndex: queue.length > 0 ? Math.max(0, Math.min(startIndex, queue.length - 1)) : -1,
        }),
      addToQueue: (track) =>
        set((state) => ({
          queue: [...state.queue, track],
        })),
      playNext: (track) =>
        set((state) => {
          const idx = state.currentIndex
          if (idx === -1) {
            return { queue: [track, ...state.queue] }
          }
          const newQueue = [
            ...state.queue.slice(0, idx + 1),
            track,
            ...state.queue.slice(idx + 1),
          ]
          return { queue: newQueue }
        }),
      setUpcomingQueue: (tracks) =>
        set((state) => {
          const idx = state.currentIndex
          if (idx === -1) {
            return { queue: tracks, currentIndex: -1 }
          }
          return {
            queue: [...state.queue.slice(0, idx + 1), ...tracks],
          }
        }),
      setCurrentIndex: (currentIndex) => set({ currentIndex }),
      updateTrackMeta: (id, meta) =>
        set((state) => ({
          queue: state.queue.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...(meta.title ? { title: meta.title } : {}),
                  ...(meta.artist ? { artist: meta.artist } : {}),
                }
              : t
          ),
        })),
      updateTrackDuration: (id, duration) =>
        set((state) => ({
          queue: state.queue.map((t) =>
            t.id === id || (t.youtubeVideoId && t.youtubeVideoId === id)
              ? { ...t, duration }
              : t
          ),
        })),
      next: () => {
        const { queue, currentIndex } = get()
        if (currentIndex + 1 < queue.length) {
          const nextIndex = currentIndex + 1
          set({ currentIndex: nextIndex })
          return queue[nextIndex] ?? null
        }
        return null
      },
      clearQueue: () => set({ queue: [], currentIndex: -1 }),
    }),
    {
      name: 'again-gain-queue',
      partialize: (state) => ({
        queue: state.queue,
        currentIndex: state.currentIndex,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
      }),
    }
  )
)
