import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '../types'
import { playbackManager } from '../adapters'
import { useQueueStore } from './queueStore'
import { useLyricsStore } from './lyricsStore'
import { throttledPlayerStorage, flushPlayerStorage } from './throttledPlayerStorage'
import { logPlaybackEvent } from '../services/debug/playbackLog'
import { isOnline } from '../services/network/onlineStatus'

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
  isEmbedBlocked: boolean
  consecutiveSkips: number
  consecutiveFailureReasons: Array<{ title: string; reason: string }>

  // Store state setters
  setCurrentTrack: (track: Track | null) => void
  setStatus: (status: PlaybackStatus) => void
  setIsPlaying: (isPlaying: boolean) => void
  setIsAutoplayBlocked: (isAutoplayBlocked: boolean) => void
  setIsEmbedBlocked: (isEmbedBlocked: boolean) => void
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
  retryCurrentTrack: () => Promise<void>
  skipToNext: () => Promise<void>
  tryNextVideoMatch: () => Promise<void>
  setAudioOnlyForCurrentTrack: () => Promise<void>
  resetCurrentTrackVideoOverride: () => Promise<void>
  setCustomVideoOverride: (videoId: string, title?: string, channel?: string) => Promise<void>
  /** Plays the current track's shorter/longer official video (officialVideoCut) and remembers that choice. */
  playOfficialVideoCut: () => Promise<void>
  /** While an official film cut plays: drop the "Video dekho" choice and play the full song again (chip comes back). */
  playFullSongInsteadOfCut: () => Promise<void>
}

let playTrackGeneration = 0
/** Bumped by every pause() (on-screen or lock-screen): a load watchdog armed before it must not resume or skip. */
let userPauseGeneration = 0
/** Changes on every user pause (on-screen or lock screen): lets the background keep-alive tell a user pause from a browser pause. */
export const getUserPauseGeneration = () => userPauseGeneration
let watchdogTimerId: ReturnType<typeof setTimeout> | null = null
let lastCountedTrackId: string | null = null

/**
 * The load watchdog fired while the tab was hidden: try play() once it is visible again, unless another track has
 * started since (genToken) or the user paused meanwhile (pauseToken), e.g. from the lock screen.
 */
function resumeWhenVisible(genToken: number, pauseToken: number, resume: () => void) {
  const onVisible = () => {
    if (document.hidden) return
    document.removeEventListener('visibilitychange', onVisible)
    if (genToken === playTrackGeneration && pauseToken === userPauseGeneration) resume()
  }
  document.addEventListener('visibilitychange', onVisible)
}

function clearWatchdogTimer() {
  if (watchdogTimerId) {
    clearTimeout(watchdogTimerId)
    watchdogTimerId = null
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMsg: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMsg)), ms)
    promise
      .then((res) => {
        clearTimeout(timer)
        resolve(res)
      })
      .catch((err) => {
        clearTimeout(timer)
        reject(err)
      })
  })
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => {
      const handleFailure = async (failedTrack: Track, reason: string) => {
        const nextSkips = isOnline() ? get().consecutiveSkips + 1 : get().consecutiveSkips
        logPlaybackEvent('skip', { id: failedTrack.id, title: failedTrack.title }, { reason, skips: nextSkips })
        void import('../components/ui/toastService').then(({ toast }) => {
          toast.info(`Skipped: ${failedTrack.title} (${reason})`)
        })

        if (!isOnline()) {
          const nextTr = useQueueStore.getState().next(false)
          if (nextTr) void get().playTrack(nextTr)
          return
        }

        const failureList = [...get().consecutiveFailureReasons, { title: failedTrack.title, reason }]
        if (nextSkips >= 3) {
          clearWatchdogTimer()
          logPlaybackEvent('playback_stopped', { id: failedTrack.id, title: failedTrack.title }, { skips: nextSkips, reason })
          set({
            consecutiveSkips: nextSkips,
            consecutiveFailureReasons: failureList,
            status: 'error',
            isPlaying: false,
            errorMessage: `Playback stopped: 3 consecutive tracks failed to play (${failureList.map((f) => `${f.title}: ${f.reason}`).join(', ')})`,
          })
          void import('../components/ui/toastService').then(({ toast }) => {
            toast.error('Playback stopped: 3 consecutive tracks failed to play')
          })
        } else {
          set({
            consecutiveSkips: nextSkips,
            consecutiveFailureReasons: failureList,
          })
          const nextTr = useQueueStore.getState().next(false)
          if (nextTr) void get().playTrack(nextTr)
        }
      }

      return {
        currentTrack: null,
        status: 'idle',
        isPlaying: false,
        isAutoplayBlocked: false,
        isEmbedBlocked: false,
        consecutiveSkips: 0,
        consecutiveFailureReasons: [],
        errorMessage: null,
        currentTime: 0,
        duration: 0,
        volume: 1,
        isMuted: false,

        setCurrentTrack: (currentTrack) => set({ currentTrack }),
        setStatus: (status) => {
          set({ status, isPlaying: status === 'playing' })
          const current = get().currentTrack
          logPlaybackEvent('yt_state', current ? { id: current.id, title: current.title } : undefined, { status })
          if (status === 'playing') {
            clearWatchdogTimer()
            set({ consecutiveSkips: 0, consecutiveFailureReasons: [], isAutoplayBlocked: false })
            if (current) {
              import('./libraryStore').then(({ useLibraryStore }) => {
                useLibraryStore.getState().addToHistory(current)
              }).catch(() => {})
            }
          }
        },
        setIsPlaying: (isPlaying) => set({ isPlaying }),
        setIsAutoplayBlocked: (isAutoplayBlocked) => set({ isAutoplayBlocked }),
        setIsEmbedBlocked: (isEmbedBlocked) => set({ isEmbedBlocked }),
        resetConsecutiveSkips: () =>
          set({ consecutiveSkips: 0, consecutiveFailureReasons: [], errorMessage: null }),
        setErrorMessage: (errorMessage) => {
          const isBlocked = Boolean(errorMessage && /150|101|100|embed|unavailable/i.test(errorMessage))
          set({ errorMessage, ...(isBlocked ? { isEmbedBlocked: true } : {}) })
          const current = get().currentTrack
          if (errorMessage) {
            logPlaybackEvent('yt_error', current ? { id: current.id, title: current.title } : undefined, errorMessage)
            if (isBlocked && current && current.resolvedFrom === 'official' && current.audioVideoId) {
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
              set({ errorMessage: null, status: 'loading', isEmbedBlocked: true })
              void playbackManager.playTrack(fallbackTrack)
            }
          }
        },
        setCurrentTime: (currentTime) => {
          set({ currentTime })
          const current = get().currentTrack
          if (current && currentTime >= 30 && lastCountedTrackId !== current.id) {
            lastCountedTrackId = current.id
            import('./libraryStore').then(({ useLibraryStore }) => {
              useLibraryStore.getState().incrementPlayCount(current.id)
            }).catch(() => {})
          }
        },
        setDuration: (duration) => {
          set({ duration })
          const current = get().currentTrack
          if (current && duration > 0 && Math.abs((current.duration || 0) - duration) > 1) {
            const updated = { ...current, duration }
            set({ currentTrack: updated })
            // An official video's length is not the song's: the queue keeps the audio length for the next play.
            if (current.resolvedFrom !== 'official') useQueueStore.getState().updateTrackDuration(current.id, duration)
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
            // An official video's title and channel ("… Full Video Song | SHIVAAY | …", "T-Series") are not the
            // song's: keep the song's, which the lyrics lookup searches LRCLIB with.
            if (current.resolvedFrom !== 'official') {
              set({
                currentTrack: {
                  ...current,
                  ...(meta.title ? { title: meta.title } : {}),
                  ...(meta.artist ? { artist: meta.artist } : {}),
                },
              })
            }
            // meta.artist is YouTube's own channel for the video now playing. Search instances list
            // "- Topic" art tracks under the plain artist name, so the resolver can take one for the official
            // video. It is still the full song: keep playing it, but mark "no official video" (chip) and remember
            // that verdict for the next play. A video the user pasted is left alone.
            if (current.resolvedFrom === 'official' && /\s-\s*topic$/i.test(meta.artist?.trim() || '')) {
              import('../services/playback/videoResolver').then(({ getResolverOverride, setCacheEntry }) => {
                if (getResolverOverride(current)?.mode === 'video') return
                setCacheEntry(current.id || current.youtubeVideoId || '', null)
                const now = get().currentTrack
                if (now?.id === current.id && now.youtubeVideoId === current.youtubeVideoId && now.resolvedFrom === 'official') {
                  logPlaybackEvent('resolve_end', { id: now.id, title: now.title }, `official pick ${now.youtubeVideoId} is a - Topic art track`)
                  set({ currentTrack: { ...now, resolvedFrom: 'audio', officialVideoMissing: true, dockTier: undefined } })
                }
              }).catch(() => {})
            }
          }
        },

        playTrack: async (track: Track, startSeconds?: number) => {
          const genToken = ++playTrackGeneration
          clearWatchdogTimer()
          set({ currentTrack: track, status: 'loading', errorMessage: null, isAutoplayBlocked: false, isEmbedBlocked: false })
          logPlaybackEvent('track_start', { id: track.id, title: track.title })

          // Cancel any in-flight background prefetch on track change
          import('../services/playback/prefetchQueue')
            .then(({ cancelPrefetch }) => cancelPrefetch())
            .catch(() => {})

          if (get().currentTrack?.id !== track.id) {
            lastCountedTrackId = null
          }

          // Offline check for non-local track
          if (track.sourceType !== 'local' && !isOnline()) {
            logPlaybackEvent('offline', { id: track.id, title: track.title })
            await handleFailure(track, 'Offline')
            return
          }

          if (track.sourceType === 'local') {
            if (!track.localFile) {
              try {
                const { getVaultAudio } = await import('../services/vault/vaultDb')
                const fileId = track.localFileId || track.id.replace(/^local:/, '')
                const item = await getVaultAudio(fileId)
                if (item?.blob) {
                  track = { ...track, localFile: item.blob }
                } else if (track.id.startsWith('local:') || track.localFileId) {
                  set({ status: 'error', errorMessage: 'Local audio file missing from vault' })
                  void import('../components/ui/toastService').then(({ toast }) => {
                    toast.error('This audio file is missing from your device. Please import it again.')
                  })
                  return
                }
              } catch {
                // Safe fallback
              }
            }

            // Start 8-second watchdog AFTER resolution
            clearWatchdogTimer()
            logPlaybackEvent('adapter_load', { id: track.id, title: track.title })
            const pauseToken = userPauseGeneration
            watchdogTimerId = setTimeout(async () => {
              const s = get()
              if (pauseToken !== userPauseGeneration) return // the user paused while it loaded: not a failure
              if (s.status !== 'playing') {
                if (typeof document !== 'undefined' && document.hidden) {
                  resumeWhenVisible(genToken, pauseToken, () => {
                    if (get().status !== 'playing') void get().play()
                  })
                  return
                }
                const err = s.errorMessage || ''
                if (/notallowed|user gesture|autoplay/i.test(err)) {
                  logPlaybackEvent('autoplay_blocked', { id: track.id, title: track.title }, err)
                  set({ isAutoplayBlocked: true, status: 'paused' })
                  return
                }
                logPlaybackEvent('watchdog_fire', { id: track.id, title: track.title })
                await handleFailure(track, 'Timeout')
              }
            }, 8000)

            await playbackManager.playTrack(track, startSeconds)
            return
          }

          // Resolve tracks with missing youtubeVideoId (e.g. pending Spotify tracks)
          if (track.sourceType === 'youtube' && !track.youtubeVideoId) {
            const resolveStartedAt = Date.now()
            logPlaybackEvent('resolve_start', { id: track.id, title: track.title }, 'pending_search')
            const query = `${track.title} ${track.artist}`.trim()
            const [{ executeSearch }, { pickBestAudioFallback }] = await Promise.all([
              import('../services/search'),
              import('../services/playback/audioFallbackGuard'),
            ])

            let res: import('../services/search').SearchResponse | null = null
            let isProviderError = false
            let timedOut = false
            let attempts = 0
            const maxAttempts = 3 // Initial + 2 retries (1s, 3s backoff)

            while (attempts < maxAttempts) {
              if (genToken !== playTrackGeneration) return
              try {
                res = await withTimeout(executeSearch(query), 6000, 'Timeout')
                timedOut = false
                if (res.results.length > 0) {
                  isProviderError = false
                  break
                }
                if (res.errorType === 'provider_error') {
                  isProviderError = true
                } else {
                  isProviderError = false
                  break
                }
              } catch (err) {
                isProviderError = true
                timedOut = err instanceof Error && /timeout/i.test(err.message)
              }

              attempts++
              if (attempts < maxAttempts) {
                const backoffMs = attempts === 1 ? 1000 : 3000
                logPlaybackEvent('resolve_retry', { id: track.id, title: track.title }, { attempt: attempts, backoffMs })
                await new Promise((r) => setTimeout(r, backoffMs))
              }
            }

            if (genToken !== playTrackGeneration) return

            if (isProviderError) {
              // Provider error after 2 retries: DO NOT SKIP, stop playback and show banner (no skip-cascade)
              clearWatchdogTimer()
              logPlaybackEvent('provider_error', { id: track.id, title: track.title }, {
                ms: Date.now() - resolveStartedAt,
                timeout: timedOut,
                status: res?.lastStatusCode || 503,
              })
              set({
                status: 'error',
                isPlaying: false,
                errorMessage: 'Search is temporarily unavailable',
              })
              void import('../components/ui/toastService').then(({ toast }) => {
                toast.error('Search is temporarily unavailable')
              })
              return
            }

            const best = res ? pickBestAudioFallback(track.title, track.artist, res.results, track.duration) : null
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
              logPlaybackEvent('resolve_end', { id: track.id, title: track.title }, {
                ms: Date.now() - resolveStartedAt,
                videoId: best.youtubeVideoId,
              })
            } else {
              logPlaybackEvent('resolve_fail', { id: track.id, title: track.title }, {
                ms: Date.now() - resolveStartedAt,
                timeout: timedOut,
                reason: 'not_found',
              })
              await handleFailure(track, 'Not found')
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
            officialVideoMissing: undefined,
            officialVideoCut: undefined,
          }

          if (track.resolvedFrom !== 'official') {
            try {
              logPlaybackEvent('resolve_start', { id: track.id, title: track.title }, 'official_video')
              const { resolveOfficialVideo, getResolverOverride, getOfficialVideoCut } = await import('../services/playback/videoResolver')
              const resolved = await withTimeout(resolveOfficialVideo(track), 6000, 'Timeout')
              if (genToken !== playTrackGeneration) return

              if (resolved) {
                const override = getResolverOverride(track)
                const cut = override?.mode === 'video' && override.videoId === resolved.videoId ? override.cut : undefined
                targetTrack = {
                  ...track,
                  youtubeVideoId: resolved.videoId,
                  audioVideoId: baseAudioId,
                  audioDuration: track.audioDuration || track.duration || undefined,
                  resolvedFrom: 'official',
                  officialVideoMissing: undefined,
                  officialVideoCut: cut
                    ? { videoId: resolved.videoId, title: resolved.title, channel: resolved.channel, duration: cut.duration }
                    : undefined,
                  dockTier: resolved.tier || 'A',
                }
              } else if (getResolverOverride(track)?.mode !== 'audio') {
                targetTrack = { ...targetTrack, officialVideoMissing: true, officialVideoCut: getOfficialVideoCut(track) ?? undefined }
              }
              logPlaybackEvent('resolve_end', { id: targetTrack.id, title: targetTrack.title })
            } catch {
              if (genToken !== playTrackGeneration) return
              targetTrack = { ...targetTrack, officialVideoMissing: true } // no official video in time
            }
          } else {
            targetTrack = track
          }

          if (genToken !== playTrackGeneration) return
          set({ currentTrack: targetTrack })

          // 8-second watchdog starts AFTER resolution and adapter load
          clearWatchdogTimer()
          logPlaybackEvent('adapter_load', { id: targetTrack.id, title: targetTrack.title })

          const pauseToken = userPauseGeneration
          watchdogTimerId = setTimeout(async () => {
            const s = get()
            if (pauseToken !== userPauseGeneration) return // the user paused while it loaded: not a failure
            if (s.status !== 'playing') {
              if (typeof document !== 'undefined' && document.hidden) {
                resumeWhenVisible(genToken, pauseToken, () => {
                  if (get().status !== 'playing') void get().play()
                })
                return
              }
              const err = s.errorMessage || ''
              if (/notallowed|user gesture|autoplay/i.test(err)) {
                logPlaybackEvent('autoplay_blocked', { id: targetTrack.id, title: targetTrack.title }, err)
                set({ isAutoplayBlocked: true, status: 'paused' })
                return
              }
              logPlaybackEvent('watchdog_fire', { id: targetTrack.id, title: targetTrack.title })
              let reason = 'Timeout'
              if (/150|101|100|embed|unavailable/i.test(err)) {
                reason = 'Embed blocked 150/101'
              } else if (!isOnline()) {
                reason = 'Offline'
              }
              await handleFailure(targetTrack, reason)
            }
          }, 8000)

          try {
            await playbackManager.playTrack(targetTrack, startSeconds)
          } catch (err) {
            if (genToken !== playTrackGeneration) return
            const msg = err instanceof Error ? err.message : String(err)
            if (/notallowed|user gesture|autoplay/i.test(msg)) {
              logPlaybackEvent('autoplay_blocked', { id: targetTrack.id, title: targetTrack.title }, msg)
              set({ isAutoplayBlocked: true, status: 'paused', errorMessage: msg })
            } else {
              set({ status: 'error', errorMessage: msg })
            }
          }

          // Background prefetch with concurrency 1, 1.5s gap, cancel on track change
          const { queue, currentIndex } = useQueueStore.getState()
          if (currentIndex >= 0 && currentIndex + 1 < queue.length) {
            const nextTracks = queue.slice(currentIndex + 1, currentIndex + 3)
            import('../services/playback/prefetchQueue')
              .then(({ queuePrefetch }) => queuePrefetch(nextTracks))
              .catch(() => {})
          }
        },

        play: async () => {
          set({ consecutiveSkips: 0, consecutiveFailureReasons: [] })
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
          userPauseGeneration++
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

        retryCurrentTrack: async () => {
          const current = get().currentTrack
          if (!current) return
          set({ consecutiveSkips: 0, consecutiveFailureReasons: [], errorMessage: null })
          await get().playTrack(current)
        },

        skipToNext: async () => {
          set({ consecutiveSkips: 0, consecutiveFailureReasons: [], errorMessage: null })
          const nextTr = useQueueStore.getState().next(true)
          if (nextTr) {
            await get().playTrack(nextTr)
          }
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
          officialVideoMissing: undefined, // the user's choice, not a missing video: no chip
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

      playOfficialVideoCut: async () => {
        const current = get().currentTrack
        const cut = current?.officialVideoCut
        if (!current || !cut) return
        const { setResolverOverride } = await import('../services/playback/videoResolver')
        setResolverOverride(current, {
          mode: 'video', videoId: cut.videoId, title: cut.title, channel: cut.channel, tier: 'A', cut: { duration: cut.duration },
        })
        // playTrack resolves through the override: official video, with the song's length kept as audioDuration.
        await get().playTrack({ ...current, officialVideoMissing: undefined, officialVideoCut: undefined })
      },

      playFullSongInsteadOfCut: async () => {
        const current = get().currentTrack
        const cut = current?.officialVideoCut
        if (!current || !cut || current.resolvedFrom !== 'official' || current.youtubeVideoId !== cut.videoId) return
        const audioId = current.audioVideoId || current.id.replace(/^yt-/, '')
        // The song as the queue has it: its audio upload and its own length (the resolver's gates compare with it).
        const song: Track = {
          ...current,
          youtubeVideoId: audioId,
          duration: current.audioDuration || current.duration,
          resolvedFrom: 'audio',
          officialVideoMissing: undefined,
          officialVideoCut: undefined,
          dockTier: undefined,
        }
        const { resetOverrideToAuto, setCacheEntry } = await import('../services/playback/videoResolver')
        resetOverrideToAuto(song) // no permanent audio-only choice: back to auto
        // Auto's verdict for this song is known: no full-length official video, this cut. Keep it, so the chip and
        // "Video dekho" come back without a new (flaky) search.
        setCacheEntry(song.id || audioId, null, { videoId: cut.videoId, title: cut.title, channel: cut.channel, duration: cut.duration })
        await get().playTrack(song)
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
    }
  },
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
