import { create } from 'zustand'
import type { Track } from '../types'

export type RepeatMode = 'off' | 'all' | 'one'

interface QueueState {
  queue: Track[]
  currentIndex: number
  shuffle: boolean
  repeatMode: RepeatMode
  setQueue: (tracks: Track[]) => void
  addToQueue: (track: Track) => void
  setCurrentIndex: (index: number) => void
  updateTrackMeta: (id: string, meta: { title?: string; artist?: string }) => void
  next: () => Track | null
  clearQueue: () => void
}

export const useQueueStore = create<QueueState>((set, get) => ({
  queue: [],
  currentIndex: -1,
  shuffle: false,
  repeatMode: 'off',
  setQueue: (queue) => set({ queue, currentIndex: queue.length > 0 ? 0 : -1 }),
  addToQueue: (track) =>
    set((state) => ({
      queue: [...state.queue, track],
    })),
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
}))
