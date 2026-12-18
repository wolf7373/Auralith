import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types'
import { usePlayerStore } from './playerStore'
import { useSleepStore } from './sleepStore'
import { useSettingsStore } from './settingsStore'
import { useLibraryStore } from './libraryStore'
import { snapshotToTrack } from './libraryTypes'
import { isOnline } from '../services/network/onlineStatus'
import { artistSpreadShuffle } from '../services/playback/artistSpreadShuffle'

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
  shuffleCyclePlayedIds: string[]

  setQueue: (tracks: Track[], startIndex?: number) => void
  shufflePlay: (tracks: Track[]) => void
  addToQueue: (track: Track) => void
  /** Appends several songs in one write (Radio). */
  addTracksToQueue: (tracks: Track[]) => void
  /** A queue for a song that plays on its own: that song (current), then `upNext`. Keeps the shuffle setting. */
  startQueueWith: (current: Track, upNext: Track[]) => void
  playNext: (track: Track) => void
  setUpcomingQueue: (tracks: Track[]) => void
  setCurrentIndex: (index: number) => void
  updateTrackMeta: (id: string, meta: { title?: string; artist?: string }) => void
  updateTrackThumbnails: (thumbs: Record<string, string>) => void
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

export function fisherYatesShuffle<T>(arr: T[]): T[] {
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
      shuffleCyclePlayedIds: [],

      setQueue: (queue, startIndex = 0) => {
        const nextIndex =
          startIndex === -1
            ? -1
            : queue.length > 0
            ? Math.max(0, Math.min(startIndex, queue.length - 1))
            : -1
        set({
          queue,
          originalQueue: [],
          currentIndex: nextIndex,
          shuffle: false,
          shuffleCyclePlayedIds: nextIndex >= 0 && queue[nextIndex] ? [queue[nextIndex]!.id] : [],
        })
      },

      shufflePlay: (tracks: Track[]) => {
        if (!tracks || tracks.length === 0) return
        const shuffled = artistSpreadShuffle(tracks)
        const first = shuffled[0]
        set({
          queue: shuffled,
          originalQueue: tracks,
          currentIndex: 0,
          shuffle: true,
          shuffleCyclePlayedIds: first ? [first.id] : [],
        })
        if (first) {
          void usePlayerStore.getState().playTrack(first)
        }
      },

      addToQueue: (track) =>
        set((state) => ({
          queue: [...state.queue, track],
          originalQueue:
            state.shuffle && state.originalQueue.length > 0
              ? [...state.originalQueue, track]
              : state.originalQueue,
        })),

      addTracksToQueue: (tracks) =>
        set((state) =>
          tracks.length === 0
            ? state
            : {
                queue: [...state.queue, ...tracks],
                originalQueue:
                  state.shuffle && state.originalQueue.length > 0
                    ? [...state.originalQueue, ...tracks]
                    : state.originalQueue,
              }
        ),

      startQueueWith: (current, upNext) =>
        set({
          queue: [current, ...upNext],
          originalQueue: [],
          currentIndex: 0,
          shuffleCyclePlayedIds: [current.id],
        }),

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

      updateTrackMeta: (id, meta) => {
        // Same guard as playerStore.updateTrackMeta: an official video's title and channel ("… Full Video Song |
        // SHIVAAY", "T-Series") are not the song's. Keep the song's in the queue too, so playing it again
        // (previous / history) searches LRCLIB with the song's title, not the video's.
        const playing = usePlayerStore.getState().currentTrack
        if (playing?.id === id && playing.resolvedFrom === 'official') return
        set((state) => {
          const updater = (t: Track) =>
            t.id === id && t.resolvedFrom !== 'official'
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
        })
      },

      updateTrackThumbnails: (thumbs) => {
        if (Object.keys(thumbs).length === 0) return
        set((state) => {
          let changed = false
          const patch = (t: Track) => {
            const rawId = t.id.replace(/^spotify:/, '')
            const next = thumbs[t.id] || thumbs[rawId] || thumbs[`spotify:${rawId}`]
            if (!next || next === t.thumbnailUrl || next.includes('mosaic.scdn.co')) return t
            changed = true
            return { ...t, thumbnailUrl: next }
          }
          const nextQueue = state.queue.map(patch)
          const nextOrig = state.originalQueue.map(patch)
          return changed ? { queue: nextQueue, originalQueue: nextOrig } : state
        })
      },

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

      clearQueue: () => set({ queue: [], originalQueue: [], currentIndex: -1, shuffleCyclePlayedIds: [] }),

      markPlayedInCycle: (trackId: string) => {
        const played = get().shuffleCyclePlayedIds
        if (!played.includes(trackId)) {
          set({ shuffleCyclePlayedIds: [...played, trackId] })
        }
      },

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
              currentIndex: origIdx !== -1 ? origIdx : 0,
              originalQueue: [],
              shuffleCyclePlayedIds: [],
            })
          } else {
            set({ shuffle: false, originalQueue: [], shuffleCyclePlayedIds: [] })
          }
        } else {
          // SHUFFLE ON: Artist-spread shuffle on whole queue keeping current track at index 0
          const original = [...state.queue]
          const idx = state.currentIndex
          if (idx === -1 || idx >= original.length) {
            const shuffled = artistSpreadShuffle(original)
            set({
              shuffle: true,
              originalQueue: original,
              queue: shuffled,
              currentIndex: -1,
              shuffleCyclePlayedIds: [],
            })
          } else {
            const current = state.queue[idx]
            const others = state.queue.filter((_, i) => i !== idx)
            const shuffledOthers = artistSpreadShuffle(others)
            const newQueue = current ? [current, ...shuffledOthers] : shuffledOthers
            set({
              shuffle: true,
              originalQueue: original,
              queue: newQueue,
              currentIndex: 0,
              shuffleCyclePlayedIds: current ? [current.id] : [],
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

        if (isManual) {
          usePlayerStore.getState().resetConsecutiveSkips()
        }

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

        // 3. Offline handling: auto-advance skips non-local to local
        if (!isOnline()) {
          let nextLocalIdx = -1
          for (let i = currentIndex + 1; i < queue.length; i++) {
            if (queue[i]?.sourceType === 'local') {
              nextLocalIdx = i
              break
            }
          }
          // natural end: through playerStore like step 4, so a vault song gets its file (blob) before it plays
          const startLocal = (idx: number): Track | null => {
            set({ currentIndex: idx })
            const nextTrack = queue[idx] ?? null
            if (!isManual && nextTrack) {
              void usePlayerStore.getState().playTrack(nextTrack)
              return null
            }
            return nextTrack
          }
          if (nextLocalIdx !== -1) return startLocal(nextLocalIdx)
          if (repeatMode === 'all') {
            for (let i = 0; i <= currentIndex; i++) {
              if (queue[i]?.sourceType === 'local') return startLocal(i)
            }
          }
          void import('../components/ui/toastService').then(({ toast }) => {
            toast.info('Offline: No local files in queue')
          })
          usePlayerStore.getState().pause()
          return null
        }

        // 4. Normal next in queue
        if (currentIndex + 1 < queue.length) {
          const nextIndex = currentIndex + 1
          const nextTrack = queue[nextIndex] ?? null
          const played = get().shuffleCyclePlayedIds
          const newPlayed = nextTrack && !played.includes(nextTrack.id) ? [...played, nextTrack.id] : played
          set({ currentIndex: nextIndex, shuffleCyclePlayedIds: newPlayed })
          if (!isManual && nextTrack && !nextTrack.youtubeVideoId) {
            void usePlayerStore.getState().playTrack(nextTrack)
            return null
          }
          return nextTrack
        }

        // 5. End of queue reached: check repeat-all
        if (repeatMode === 'all' && queue.length > 0) {
          if (shuffle) {
            // New shuffle cycle on repeat-all loop: first track != immediate last track
            const lastTrack = currentIndex >= 0 ? queue[currentIndex] : null
            const reshuffled = artistSpreadShuffle(queue)
            if (reshuffled.length > 1 && lastTrack && reshuffled[0]?.id === lastTrack.id) {
              const temp = reshuffled[0]
              reshuffled[0] = reshuffled[1]!
              reshuffled[1] = temp
            }
            const nextTrack = reshuffled[0] ?? null
            set({
              queue: reshuffled,
              currentIndex: 0,
              shuffleCyclePlayedIds: nextTrack ? [nextTrack.id] : [],
            })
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

        // 6. Queue exhausted (repeat off or repeat-one bypassed manually)
        return null
      },

      smartPrevious: (currentTime: number) => {
        const { queue, currentIndex } = get()
        const current = currentIndex >= 0 ? queue[currentIndex] : null
        const isSmartPrevious = useSettingsStore.getState().smartPrevious

        if (isSmartPrevious && currentTime > 3) {
          usePlayerStore.getState().seek(0)
          return { action: 'seek', seconds: 0 }
        }

        // Default behavior (smart previous OFF): 1 press = ALWAYS previous track from played history (libraryStore.history), not queue index; if history empty, restart track
        const history = useLibraryStore.getState().history
        let prevSnap: import('./libraryTypes').TrackSnapshot | null = null
        if (history.length > 0) {
          if (current && history[0]?.track.id === current.id) {
            prevSnap = history[1]?.track ?? null
          } else {
            prevSnap = history[0]?.track ?? null
          }
        }

        if (prevSnap) {
          const inQueueIdx = queue.findIndex((t) => t.id === prevSnap!.id)
          if (inQueueIdx !== -1) {
            set({ currentIndex: inQueueIdx })
            const prevTrack = queue[inQueueIdx]
            if (prevTrack) {
              return { action: 'play', track: prevTrack }
            }
          } else {
            const prevTrack = snapshotToTrack(prevSnap)
            return { action: 'play', track: prevTrack }
          }
        }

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
      partialize: (state) => {
        const slimTrack = (t: import('../types').Track) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          duration: t.duration,
          thumbnailUrl: t.thumbnailUrl,
          sourceType: t.sourceType,
          youtubeVideoId: t.youtubeVideoId,
          audioVideoId: t.audioVideoId,
          localFileId: t.localFileId,
        })
        return {
          queue: (state.queue || []).slice(0, 500).map(slimTrack),
          originalQueue: (state.originalQueue || []).slice(0, 500).map(slimTrack),
          currentIndex: state.currentIndex,
          shuffle: state.shuffle,
          repeatMode: state.repeatMode,
          shuffleCyclePlayedIds: state.shuffleCyclePlayedIds || [],
        }
      },
    }
  )
)
