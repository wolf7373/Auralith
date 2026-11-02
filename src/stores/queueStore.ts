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
    set((state) => {
      const newQueue = [...state.queue, track]
      return {
        queue: newQueue,
        currentIndex: state.currentIndex === -1 ? 0 : state.currentIndex,
      }
    }),
  setCurrentIndex: (currentIndex) => set({ currentIndex }),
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
