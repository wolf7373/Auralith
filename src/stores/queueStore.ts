import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types'
import { usePlayerStore } from './playerStore'
import { useSleepStore } from './sleepStore'

export type RepeatMode = 'off' | 'all' | 'one'

export interface PreviousResult {
  action: 'seek' | 'play'
  track?: Track
  seconds?: number
}

interface QueueState {
  queue: Track[]
  originalQueue: Track[]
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
  clearQueue: () => void

  // Phase 5b Playback Controls
  toggleShuffle: () => void
  setShuffle: (shuffle: boolean) => void
  cycleRepeatMode: () => void
  setRepeatMode: (mode: RepeatMode) => void
  next: (isManual?: boolean) => Track | null
  smartPrevious: (currentTime: number) => PreviousResult
  reorderQueue: (fromIndex: number, toIndex: number) => void
  moveQueueItem: (index: number, direction: 'up' | 'down') => void
  removeFromQueue: (index: number) => void
}

function fisherYatesShuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = copy[i]
    const swap = copy[j]
    if (temp !== undefined && swap !== undefined) {
      copy[i] = swap
      copy[j] = temp
    }
  }
  return copy
}

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      queue: [],
      originalQueue: [],
      currentIndex: -1,
      shuffle: false,
      repeatMode: 'off',

      setQueue: (queue, startIndex = 0) => {
        const nextIndex = queue.length > 0 ? Math.max(0, Math.min(startIndex, queue.length - 1)) : -1
        set({
          queue,
          originalQueue: [],
          currentIndex: nextIndex,
          shuffle: false,
        })
      },

      addToQueue: (track) =>
        set((state) => ({
          queue: [...state.queue, track],
          originalQueue:
            state.shuffle && state.originalQueue.length > 0
              ? [...state.originalQueue, track]
              : state.originalQueue,
        })),

      playNext: (track) =>
        set((state) => {
          const idx = state.currentIndex
          if (idx === -1) {
            return {
              queue: [track, ...state.queue],
              originalQueue: state.shuffle && state.originalQueue.length > 0
                ? [track, ...state.originalQueue]
                : state.originalQueue,
            }
          }
          const nextQueue = [
            ...state.queue.slice(0, idx + 1),
            track,
            ...state.queue.slice(idx + 1),
          ]
          let nextOrig = state.originalQueue
          if (state.shuffle && state.originalQueue.length > 0) {
            const currentTrack = state.queue[idx]
            const origIdx = currentTrack
              ? state.originalQueue.findIndex((t) => t.id === currentTrack.id)
              : -1
            if (origIdx !== -1) {
              nextOrig = [
                ...state.originalQueue.slice(0, origIdx + 1),
                track,
                ...state.originalQueue.slice(origIdx + 1),
              ]
            } else {
              nextOrig = [...state.originalQueue, track]
            }
          }
          return { queue: nextQueue, originalQueue: nextOrig }
        }),

      setUpcomingQueue: (tracks) =>
        set((state) => {
          const idx = state.currentIndex
          if (idx === -1) {
            return { queue: tracks, currentIndex: -1, originalQueue: [] }
          }
          return {
            queue: [...state.queue.slice(0, idx + 1), ...tracks],
            originalQueue: state.shuffle ? [] : state.originalQueue,
          }
        }),

      setCurrentIndex: (currentIndex) => set({ currentIndex }),

      updateTrackMeta: (id, meta) =>
        set((state) => {
          const updater = (t: Track) =>
            t.id === id
              ? {
                  ...t,
                  ...(meta.title ? { title: meta.title } : {}),
                  ...(meta.artist ? { artist: meta.artist } : {}),
                }
              : t
          return {
            queue: state.queue.map(updater),
            originalQueue: state.originalQueue.map(updater),
          }
        }),

      updateTrackDuration: (id, duration) =>
        set((state) => {
          const updater = (t: Track) =>
            t.id === id || (t.youtubeVideoId && t.youtubeVideoId === id)
              ? { ...t, duration }
              : t
          return {
            queue: state.queue.map(updater),
            originalQueue: state.originalQueue.map(updater),
          }
        }),

      clearQueue: () => set({ queue: [], originalQueue: [], currentIndex: -1 }),

      toggleShuffle: () => {
        const state = get()
        if (state.shuffle) {
          // SHUFFLE OFF: Restore original order
          if (state.originalQueue.length > 0) {
            const currentTrack = state.currentIndex >= 0 ? state.queue[state.currentIndex] : null
            const origIdx = currentTrack
              ? state.originalQueue.findIndex((t) => t.id === currentTrack.id)
              : -1
            set({
              shuffle: false,
              queue: state.originalQueue,
              currentIndex: origIdx,
              originalQueue: [],
            })
          } else {
            set({ shuffle: false, originalQueue: [] })
          }
        } else {
          // SHUFFLE ON: Fisher-Yates on remaining Up next; keep current track
          const original = [...state.queue]
          const idx = state.currentIndex
          if (idx === -1) {
            set({
              shuffle: true,
              originalQueue: original,
              queue: fisherYatesShuffle(original),
            })
          } else {
            const history = state.queue.slice(0, idx)
            const current = state.queue[idx]
            const remaining = state.queue.slice(idx + 1)
            const shuffledRemaining = fisherYatesShuffle(remaining)
            const newQueue = current
              ? [...history, current, ...shuffledRemaining]
              : [...history, ...shuffledRemaining]
            set({
              shuffle: true,
              originalQueue: original,
              queue: newQueue,
              currentIndex: idx,
            })
          }
        }
      },

      setShuffle: (shuffle: boolean) => {
        if (get().shuffle !== shuffle) {
          get().toggleShuffle()
        }
      },

      cycleRepeatMode: () => {
        const order: RepeatMode[] = ['off', 'all', 'one']
        const current = get().repeatMode
        const nextIdx = (order.indexOf(current) + 1) % order.length
        const nextMode = order[nextIdx] ?? 'off'
        set({ repeatMode: nextMode })
      },

      setRepeatMode: (repeatMode: RepeatMode) => set({ repeatMode }),

      next: (isManual = false) => {
        const { queue, currentIndex, repeatMode, shuffle } = get()

        // 1. Sleep timer "End of track" check on natural ended
        if (!isManual) {
          const sleepStopped = useSleepStore.getState().onTrackEnded()
          if (sleepStopped) return null
        }

        // 2. Repeat-one behavior on natural end
        if (repeatMode === 'one' && !isManual) {
          const current = currentIndex >= 0 ? queue[currentIndex] : null
          if (current) {
            usePlayerStore.getState().seek(0)
            void usePlayerStore.getState().play()
            return null // Returns null so PlaybackAdapterManager doesn't reload iframe
          }
        }

        // 3. Normal next in queue
        if (currentIndex + 1 < queue.length) {
          const nextIndex = currentIndex + 1
          set({ currentIndex: nextIndex })
          const nextTrack = queue[nextIndex] ?? null
          if (!isManual && nextTrack && !nextTrack.youtubeVideoId) {
            void usePlayerStore.getState().playTrack(nextTrack)
            return null
          }
          return nextTrack
        }

        // 4. End of queue reached: check repeat-all
        if (repeatMode === 'all' && queue.length > 0) {
          if (shuffle) {
            // New shuffle cycle on repeat-all loop
            const reshuffled = fisherYatesShuffle(queue)
            set({ queue: reshuffled, currentIndex: 0 })
            const nextTrack = reshuffled[0] ?? null
            if (!isManual && nextTrack && !nextTrack.youtubeVideoId) {
              void usePlayerStore.getState().playTrack(nextTrack)
              return null
            }
            return nextTrack
          }
          set({ currentIndex: 0 })
          const nextTrack = queue[0] ?? null
          if (!isManual && nextTrack && !nextTrack.youtubeVideoId) {
            void usePlayerStore.getState().playTrack(nextTrack)
            return null
          }
          return nextTrack
        }

        // 5. Queue exhausted (repeat off or repeat-one bypassed manually)
        return null
      },

      smartPrevious: (currentTime: number) => {
        const { queue, currentIndex } = get()
        // If track has progressed beyond 3 seconds, seek to start
        if (currentTime > 3) {
          usePlayerStore.getState().seek(0)
          return { action: 'seek', seconds: 0 }
        }

        // Within first 3 seconds: go to previous track in history
        if (currentIndex > 0) {
          const prevIndex = currentIndex - 1
          set({ currentIndex: prevIndex })
          const prevTrack = queue[prevIndex]
          if (prevTrack) {
            return { action: 'play', track: prevTrack }
          }
        }

        // If history is empty (currentIndex <= 0 or -1), restart track
        usePlayerStore.getState().seek(0)
        return { action: 'seek', seconds: 0 }
      },

      reorderQueue: (fromIndex: number, toIndex: number) => {
        const state = get()
        if (
          fromIndex < 0 ||
          fromIndex >= state.queue.length ||
          toIndex < 0 ||
          toIndex >= state.queue.length ||
          fromIndex === toIndex
        ) {
          return
        }

        const nextQueue = [...state.queue]
        const [moved] = nextQueue.splice(fromIndex, 1)
        if (!moved) return
        nextQueue.splice(toIndex, 0, moved)

        // Adjust currentIndex so currently playing track remains identical
        let newIndex = state.currentIndex
        if (state.currentIndex === fromIndex) {
          newIndex = toIndex
        } else if (fromIndex < state.currentIndex && toIndex >= state.currentIndex) {
          newIndex = state.currentIndex - 1
        } else if (fromIndex > state.currentIndex && toIndex <= state.currentIndex) {
          newIndex = state.currentIndex + 1
        }

        set({ queue: nextQueue, currentIndex: newIndex })
      },

      moveQueueItem: (index: number, direction: 'up' | 'down') => {
        const target = direction === 'up' ? index - 1 : index + 1
        get().reorderQueue(index, target)
      },

      removeFromQueue: (index: number) => {
        const state = get()
        if (index < 0 || index >= state.queue.length) return

        const removed = state.queue[index]
        const nextQueue = state.queue.filter((_, i) => i !== index)

        let newIndex = state.currentIndex
        if (index < state.currentIndex) {
          newIndex = state.currentIndex - 1
        } else if (index === state.currentIndex) {
          newIndex = nextQueue.length > 0 ? Math.min(state.currentIndex, nextQueue.length - 1) : -1
        }

        let nextOrig = state.originalQueue
        if (removed && state.shuffle && state.originalQueue.length > 0) {
          nextOrig = state.originalQueue.filter((t) => t.id !== removed.id)
        }

        set({
          queue: nextQueue,
          currentIndex: newIndex,
          originalQueue: nextOrig,
        })
      },
    }),
    {
      name: 'again-gain-queue',
      partialize: (state) => ({
        queue: state.queue,
        originalQueue: state.originalQueue,
        currentIndex: state.currentIndex,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
      }),
    }
  )
)
