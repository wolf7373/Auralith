import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types'
import { playbackManager } from '../adapters'
import { useQueueStore } from './queueStore'
import { useLyricsStore } from './lyricsStore'
import { throttledPlayerStorage, flushPlayerStorage } from './throttledPlayerStorage'

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'

export interface PlayerState {
  currentTrack: Track | null
  status: PlaybackStatus
  isPlaying: boolean
  errorMessage: string | null
  currentTime: number
  duration: number
  volume: number
  isMuted: boolean
  isAutoplayBlocked: boolean
  consecutiveSkips: number

  // Store state setters
  setCurrentTrack: (track: Track | null) => void
  setStatus: (status: PlaybackStatus) => void
  setIsPlaying: (isPlaying: boolean) => void
  setIsAutoplayBlocked: (isAutoplayBlocked: boolean) => void
  setErrorMessage: (errorMessage: string | null) => void
  resetConsecutiveSkips: () => void
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  setIsMuted: (isMuted: boolean) => void
  updateTrackMeta: (id: string, meta: { title?: string; artist?: string }) => void

  // Playback control actions
  playTrack: (track: Track, startSeconds?: number) => Promise<void>
  play: () => Promise<void>
  pause: () => void
  seek: (seconds: number) => void
  toggleMute: () => void
  tryNextVideoMatch: () => Promise<void>
  setAudioOnlyForCurrentTrack: () => Promise<void>
  resetCurrentTrackVideoOverride: () => Promise<void>
  setCustomVideoOverride: (videoId: string, title?: string, channel?: string) => Promise<void>
}

let playTrackGeneration = 0
let watchdogTimerId: ReturnType<typeof setTimeout> | null = null

function clearWatchdogTimer() {
  if (watchdogTimerId) {
    clearTimeout(watchdogTimerId)
    watchdogTimerId = null
  }
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      currentTrack: null,
      status: 'idle',
      isPlaying: false,
      isAutoplayBlocked: false,
      consecutiveSkips: 0,
      errorMessage: null,
      currentTime: 0,
      duration: 0,
      volume: 1,
      isMuted: false,

      setCurrentTrack: (currentTrack) => set({ currentTrack }),
      setStatus: (status) => {
        set({ status, isPlaying: status === 'playing' })
        if (status === 'playing') {
          clearWatchdogTimer()
          set({ consecutiveSkips: 0, isAutoplayBlocked: false })
        }
      },
      setIsPlaying: (isPlaying) => set({ isPlaying }),
      setIsAutoplayBlocked: (isAutoplayBlocked) => set({ isAutoplayBlocked }),
      resetConsecutiveSkips: () => set({ consecutiveSkips: 0 }),
      setErrorMessage: (errorMessage) => {
        set({ errorMessage })
        if (errorMessage) {
          const current = get().currentTrack
          const isEmbedBlocked = /150|101|100|embed|unavailable/i.test(errorMessage)
          if (isEmbedBlocked && current && current.resolvedFrom === 'official' && current.audioVideoId) {
            console.warn(
              `[Playback] Official video embed blocked (${errorMessage}), falling back to audio track: ${current.audioVideoId}`
            )
            import('../services/playback/videoResolver').then(({ setCacheEntry }) => {
              setCacheEntry(current.id || current.youtubeVideoId || '', null)
            }).catch(() => {})
            const fallbackTrack: Track = {
              ...current,
              youtubeVideoId: current.audioVideoId,
              resolvedFrom: 'audio',
            }
            set({ errorMessage: null, status: 'loading' })
            void playbackManager.playTrack(fallbackTrack)
          }
        }
      },
      setCurrentTime: (currentTime) => set({ currentTime }),
      setDuration: (duration) => {
        set({ duration })
        const current = get().currentTrack
        if (current && duration > 0 && Math.abs((current.duration || 0) - duration) > 1) {
          const updated = { ...current, duration }
          set({ currentTrack: updated })
          useQueueStore.getState().updateTrackDuration(current.id, duration)
        }
        useLyricsStore.getState().updatePlayingDuration(duration)
      },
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

      playTrack: async (track: Track, startSeconds?: number) => {
        const genToken = ++playTrackGeneration
        clearWatchdogTimer()
        set({ status: 'loading', errorMessage: null, isAutoplayBlocked: false })

        // 8-second watchdog: if status does not become playing, handle autoplay block or auto-skip
        watchdogTimerId = setTimeout(async () => {
          const s = get()
          if (s.status !== 'playing') {
            const err = s.errorMessage || ''
            const isBlocked = /notallowed|user gesture|autoplay/i.test(err)
            if (isBlocked) {
              set({ isAutoplayBlocked: true })
              return
            }
            const nextSkips = s.consecutiveSkips + 1
            if (nextSkips >= 3) {
              set({
                consecutiveSkips: nextSkips,
                status: 'error',
                errorMessage: 'Playback stopped: 3 consecutive tracks failed to play',
              })
              void import('../components/ui/Toast').then(({ toast }) => {
                toast.error('Playback stopped: 3 consecutive tracks failed to play')
              })
            } else {
              set({ consecutiveSkips: nextSkips })
              void import('../components/ui/Toast').then(({ toast }) => {
                toast.info(`Skipped: ${track.title}`)
              })
              const nextTr = useQueueStore.getState().next(false)
              if (nextTr) {
                void get().playTrack(nextTr)
              }
            }
          }
        }, 8000)

        if (track.sourceType === 'local') {
          await playbackManager.playTrack(track, startSeconds)
          return
        }

        // Resolve tracks with missing youtubeVideoId (e.g. pending Spotify tracks)
        if (
          track.sourceType === 'youtube' &&
          !track.youtubeVideoId
        ) {
          try {
            const query = `${track.title} ${track.artist}`.trim()
            const [{ executeSearch }, { pickBestAudioFallback }] = await Promise.all([
              import('../services/search'),
              import('../services/playback/audioFallbackGuard'),
            ])
            const res = await executeSearch(query)
            if (genToken !== playTrackGeneration) return
            const best = pickBestAudioFallback(track.title, track.artist, res.results, track.duration)
            if (best?.youtubeVideoId) {
              track = {
                ...track,
                youtubeVideoId: best.youtubeVideoId,
                audioVideoId: best.youtubeVideoId,
                duration: best.duration || track.duration,
                thumbnailUrl: track.thumbnailUrl || best.thumbnailUrl,
              }
              useQueueStore.getState().updateTrackMeta(track.id, {
                title: track.title,
                artist: track.artist,
              })
              useQueueStore.getState().updateTrackDuration(track.id, track.duration)
            } else {
              throw new Error(`No playable YouTube video found for: ${track.title}`)
            }
          } catch (err) {
            if (genToken !== playTrackGeneration) return
            const msg = err instanceof Error ? err.message : String(err)
            set({ status: 'error', errorMessage: msg })
            return
          }
        }

        const baseAudioId =
          track.audioVideoId || track.youtubeVideoId || track.id.replace(/^yt-/, '')

        let targetTrack: Track = {
          ...track,
          audioVideoId: baseAudioId,
          youtubeVideoId: baseAudioId,
          resolvedFrom: 'audio',
        }

        if (track.resolvedFrom !== 'official') {
          try {
            const { resolveOfficialVideo } = await import('../services/playback/videoResolver')
            const resolved = await resolveOfficialVideo(track)
            if (genToken !== playTrackGeneration) return

            if (resolved) {
              targetTrack = {
                ...track,
                youtubeVideoId: resolved.videoId,
                audioVideoId: baseAudioId,
                resolvedFrom: 'official',
                dockTier: resolved.tier || 'A',
              }
            }
          } catch {
            if (genToken !== playTrackGeneration) return
          }
        } else {
          targetTrack = track
        }

        if (genToken !== playTrackGeneration) return
        try {
          await playbackManager.playTrack(targetTrack, startSeconds)
        } catch (err) {
          if (genToken !== playTrackGeneration) return
          const msg = err instanceof Error ? err.message : String(err)
          if (/notallowed|user gesture|autoplay/i.test(msg)) {
            set({ isAutoplayBlocked: true, status: 'paused', errorMessage: msg })
          } else {
            set({ status: 'error', errorMessage: msg })
          }
        }

        // Background prefetch for next 1-2 tracks in queue
        const { queue, currentIndex } = useQueueStore.getState()
        if (currentIndex >= 0 && currentIndex + 1 < queue.length) {
          const { prefetchOfficialVideo } = await import('../services/playback/videoResolver')
          const next1 = queue[currentIndex + 1]
          if (next1) prefetchOfficialVideo(next1)
          const next2 = queue[currentIndex + 2]
          if (next2) prefetchOfficialVideo(next2)
        }
      },

      play: async () => {
        const current = get().currentTrack
        const savedTime = get().currentTime
        const adapter = playbackManager.getActiveAdapter()
        if (!adapter && current) {
          if (current.sourceType === 'local' && !current.localFile && !current.sourceUrl) {
            set({
              status: 'error',
              errorMessage:
                'Local audio file expired on refresh. Please re-select the file from Library.',
            })
            return
          }
          await get().playTrack(current, savedTime)
        } else {
          await playbackManager.play()
        }
      },

      pause: () => {
        playbackManager.pause()
        set({ isPlaying: false, status: 'paused' })
        flushPlayerStorage()
      },

      seek: (seconds: number) => {
        playbackManager.seek(seconds)
        set({ currentTime: seconds })
        flushPlayerStorage()
      },

      toggleMute: () => {
        const nextMuted = !get().isMuted
        get().setIsMuted(nextMuted)
      },

      tryNextVideoMatch: async () => {
        const current = get().currentTrack
        if (!current) return
        const { tryNextCandidate } = await import('../services/playback/videoResolver')
        const next = await tryNextCandidate(current)
        if (next) {
          const updated: Track = {
            ...current,
            youtubeVideoId: next.videoId,
            resolvedFrom: 'official',
            dockTier: next.tier || 'A',
          }
          set({ currentTrack: updated, status: 'loading' })
          await playbackManager.playTrack(updated)
        }
      },

      setAudioOnlyForCurrentTrack: async () => {
        const current = get().currentTrack
        if (!current) return
        const { setOverrideAudioOnly } = await import('../services/playback/videoResolver')
        setOverrideAudioOnly(current)
        const updated: Track = {
          ...current,
          youtubeVideoId: current.audioVideoId || current.youtubeVideoId,
          resolvedFrom: 'audio',
        }
        set({ currentTrack: updated, status: 'loading' })
        await playbackManager.playTrack(updated)
      },

      resetCurrentTrackVideoOverride: async () => {
        const current = get().currentTrack
        if (!current) return
        const { resetOverrideToAuto } = await import('../services/playback/videoResolver')
        resetOverrideToAuto(current)
        await get().playTrack(current)
      },

      setCustomVideoOverride: async (videoId: string, title?: string, channel?: string) => {
        const current = get().currentTrack
        if (!current) return
        const { setResolverOverride } = await import('../services/playback/videoResolver')
        setResolverOverride(current, {
          mode: 'video',
          videoId,
          title: title || current.title,
          channel: channel || '',
          tier: 'A',
        })
        const updated: Track = {
          ...current,
          youtubeVideoId: videoId,
          resolvedFrom: 'official',
          dockTier: 'A',
        }
        set({ currentTrack: updated, status: 'loading' })
        await playbackManager.playTrack(updated)
      },
    }),
    {
      name: 'again-gain-player',
      storage: throttledPlayerStorage,
      partialize: (state) => ({
        currentTrack: state.currentTrack,
        volume: state.volume,
        isMuted: state.isMuted,
        currentTime: state.currentTime,
        duration: state.duration,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isPlaying = false
          state.status = state.currentTrack ? 'paused' : 'idle'
          state.errorMessage = null
        }
      },
    }
  )
)
