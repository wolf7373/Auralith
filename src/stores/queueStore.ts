import { create } from 'zustand'
import type { Track } from '../types'

export type RepeatMode = 'off' | 'all' | 'one'

interface QueueState {
  queue: Track[]
  history: Track[]
  currentIndex: number
  shuffle: boolean
  repeatMode: RepeatMode
  setQueue: (queue: Track[]) => void
  setCurrentIndex: (index: number) => void
  setShuffle: (shuffle: boolean) => void
  setRepeatMode: (mode: RepeatMode) => void
  clearQueue: () => void
}

export const useQueueStore = create<QueueState>((set) => ({
  queue: [],
  history: [],
  currentIndex: -1,
  shuffle: false,
  repeatMode: 'off',
  setQueue: (queue) => set({ queue }),
  setCurrentIndex: (currentIndex) => set({ currentIndex }),
  setShuffle: (shuffle) => set({ shuffle }),
  setRepeatMode: (repeatMode) => set({ repeatMode }),
  clearQueue: () => set({ queue: [], currentIndex: -1 }),
}))

