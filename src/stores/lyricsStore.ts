import { create } from 'zustand'
import type { Track } from '../types'
import {
  type LyricLine,
  type LyricsStatus,
  type LyricsData,
  type LyricsGrade,
  type LyricsSource,
  type LrclibResponse,
  fetchLyricsCandidatesPool,
  pickLyricsForPlayback,
  cachedLyricsNeedVideoNotice,
  parseLrc,
  fetchVideoCaptions,
  getPastedLyrics,
  savePastedLyrics,
  detectLyricsScript,
  resolveEffectiveScriptView,
  cleanMixedScriptLine,
  type DetectedScript,
} from '../services/lyrics'
import { usePlayerStore } from './playerStore'
import { useSettingsStore } from './settingsStore'
import { isOnline } from '../services/network/onlineStatus'

const LYRICS_CACHE_KEY = 'again-gain-lyrics-cache-v1'
const LYRICS_OFFSETS_KEY = 'again-gain-lyrics-offsets-v1'
const SCRIPT_STORAGE_KEY = 'again-gain-lyrics-script'
const MAX_CACHE_ENTRIES = 50
export const DEFAULT_VOCAL_LEAD_OFFSET = 0.18 // +0.18s vocal lead

interface LyricsState {
  currentTrackId: string | null
  status: LyricsStatus
  lines: LyricLine[]
  plainText: string | null
  trackName: string | null
  artistName: string | null
  userOffset: number
  generationToken: number
  isApproximate: boolean
  grade: LyricsGrade
  source: LyricsSource
  durationDiff: number
  captionsLabel?: string
  cachedCandidates: LrclibResponse[]
  /** Duration (s) of the LRCLIB lyrics in use. */
  lyricsDuration: number
  /** Synced lyrics are timed for the audio while a longer official video plays (videoVersion rule, case b). */
  videoVersionNotice: boolean
  scriptPreference: 'original' | 'roman'
  detectedScript: DetectedScript

  // Actions
  fetchLyricsForTrack: (track: Track | null, playingDuration?: number) => Promise<void>
  tryAutoCaptionsForCurrentTrack: (track: Track) => Promise<void>
  updatePlayingDuration: (duration: number) => void
  applyCustomLyrics: (data: LyricsData) => void
  setUserOffset: (offset: number) => void
  adjustUserOffset: (delta: number) => void
  resetUserOffset: () => void
  setScriptPreference: (pref: 'original' | 'roman') => void
  savePastedLyricsForCurrentTrack: (text: string) => void
  reset: () => void
}

function getTrackKey(track: Track): string {
  if (track.audioVideoId) return `audio:${track.audioVideoId}`
  if (track.id) return `id:${track.id}`
  return `meta:${track.title}::${track.artist}`.toLowerCase()
}

function loadScriptPreference(): 'original' | 'roman' {
  if (typeof window === 'undefined' || !window.localStorage) return 'roman'
  try {
    const raw = window.localStorage.getItem(SCRIPT_STORAGE_KEY)
    if (raw === 'original' || raw === 'roman') return raw
  } catch {
    // Ignore storage read error
  }
  return 'roman'
}

function computeScriptPreferenceForText(
  text: string
): { pref: 'original' | 'roman'; detectedScript: DetectedScript } {
  const det = detectLyricsScript(text)
  const settings = useSettingsStore.getState()
  const pref = resolveEffectiveScriptView(
    det.script,
    settings.lyricsScriptDefault,
    settings.scriptOverrides
  )
  return { pref, detectedScript: det.script }
}

let memoryCache: Map<string, { data: LyricsData; accessedAt: number }> | null = null
let memoryOffsets: Map<string, number> | null = null

function loadCache(): Map<string, { data: LyricsData; accessedAt: number }> {
  if (memoryCache) return memoryCache
  memoryCache = new Map()
  if (typeof window === 'undefined' || !window.localStorage) return memoryCache
  try {
    const raw = window.localStorage.getItem(LYRICS_CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Array<[string, { data: LyricsData; accessedAt: number }]>
      if (Array.isArray(parsed)) {
        memoryCache = new Map(parsed)
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return memoryCache
}

let saveCacheTimer: ReturnType<typeof setTimeout> | null = null
function saveCache(cache: Map<string, { data: LyricsData; accessedAt: number }>) {
  if (typeof window === 'undefined' || !window.localStorage) return
  if (saveCacheTimer) clearTimeout(saveCacheTimer)
  saveCacheTimer = setTimeout(() => {
    try {
      if (cache.size > MAX_CACHE_ENTRIES) {
        const entries = Array.from(cache.entries()).sort(
          (a, b) => a[1].accessedAt - b[1].accessedAt
        )
        const toRemove = entries.slice(0, cache.size - MAX_CACHE_ENTRIES)
        for (const [k] of toRemove) {
          cache.delete(k)
        }
      }
      const serialized = JSON.stringify(Array.from(cache.entries()))
      window.localStorage.setItem(LYRICS_CACHE_KEY, serialized)
    } catch {
      // Ignore storage write error
    }
  }, 400)
}

function loadOffsets(): Map<string, number> {
  if (memoryOffsets) return memoryOffsets
  memoryOffsets = new Map()
  if (typeof window === 'undefined' || !window.localStorage) return memoryOffsets
  try {
    const raw = window.localStorage.getItem(LYRICS_OFFSETS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, number>
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number') memoryOffsets.set(k, v)
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return memoryOffsets
}

let saveOffsetTimer: ReturnType<typeof setTimeout> | null = null
function saveOffset(trackKey: string, offset: number) {
  const offsets = loadOffsets()
  offsets.set(trackKey, offset)
  if (typeof window === 'undefined' || !window.localStorage) return
  if (saveOffsetTimer) clearTimeout(saveOffsetTimer)
  saveOffsetTimer = setTimeout(() => {
    try {
      const obj: Record<string, number> = {}
      for (const [k, v] of offsets.entries()) {
        obj[k] = v
      }
      window.localStorage.setItem(LYRICS_OFFSETS_KEY, JSON.stringify(obj))
    } catch {
      // Ignore storage write error
    }
  }, 400)
}

let generationCounter = 0

export const useLyricsStore = create<LyricsState>((set, get) => ({
  currentTrackId: null,
  status: 'idle',
  lines: [],
  plainText: null,
  trackName: null,
  artistName: null,
  userOffset: DEFAULT_VOCAL_LEAD_OFFSET,
  generationToken: 0,
  isApproximate: false,
  grade: 'exact',
  source: 'lrclib',
  durationDiff: 0,
  cachedCandidates: [],
  lyricsDuration: 0,
  videoVersionNotice: false,
  scriptPreference: loadScriptPreference(),
  detectedScript: 'unknown',

  fetchLyricsForTrack: async (track: Track | null, playingDuration?: number) => {
    const token = ++generationCounter

    if (!track) {
      set({
        currentTrackId: null,
        status: 'idle',
        lines: [],
        plainText: null,
        trackName: null,
        artistName: null,
        userOffset: DEFAULT_VOCAL_LEAD_OFFSET,
        generationToken: token,
        isApproximate: false,
        grade: 'exact',
        source: 'lrclib',
        durationDiff: 0,
        cachedCandidates: [],
        lyricsDuration: 0,
        videoVersionNotice: false,
      })
      return
    }

    if (track.id === get().currentTrackId && get().status !== 'idle') {
      return
    }

    const trackKey = getTrackKey(track)
    const savedOffsets = loadOffsets()
    const trackOffset = savedOffsets.has(trackKey)
      ? savedOffsets.get(trackKey)!
      : DEFAULT_VOCAL_LEAD_OFFSET

    set({
      currentTrackId: track.id,
      status: 'loading',
      lines: [],
      plainText: null,
      trackName: null,
      artistName: null,
      userOffset: trackOffset,
      generationToken: token,
      isApproximate: false,
      grade: 'exact',
      source: 'lrclib',
      durationDiff: 0,
      cachedCandidates: [],
      lyricsDuration: 0,
      videoVersionNotice: false,
    })

    // 1. Check Pasted Lyrics
    const pasted = getPastedLyrics(track.id)
    if (pasted) {
      if (get().generationToken === token) {
        const textSample = pasted.lines.map((l) => l.text).join(' ') || pasted.plainText || `${track.title} ${track.artist}`
        const { pref, detectedScript } = computeScriptPreferenceForText(textSample)
        set({
          status: pasted.status,
          lines: pasted.lines,
          plainText: pasted.plainText || null,
          trackName: track.title,
          artistName: track.artist,
          isApproximate: false,
          grade: 'exact',
          source: 'pasted',
          durationDiff: 0,
          scriptPreference: pref,
          detectedScript,
        })
      }
      return
    }

    // 2. Check LRU Cache
    const cache = loadCache()
    const cached = cache.get(trackKey)
    if (cached) {
      cached.accessedAt = Date.now()
      saveCache(cache)
      if (get().generationToken === token) {
        const textSample = cached.data.lines.map((l) => l.text).join(' ') || cached.data.plainText || `${track.title} ${track.artist}`
        const { pref, detectedScript } = computeScriptPreferenceForText(textSample)
        const live = usePlayerStore.getState().currentTrack
        const fromLrclib = (cached.data.source || 'lrclib') === 'lrclib'
        set({
          lyricsDuration: cached.data.duration || 0,
          videoVersionNotice:
            live?.id === track.id &&
            fromLrclib &&
            cachedLyricsNeedVideoNotice(live, live.duration, cached.data.status === 'synced', cached.data.duration),
          status: cached.data.status,
          lines: cached.data.lines,
          plainText: cached.data.plainText || null,
          trackName: cached.data.trackName || null,
          artistName: cached.data.artistName || null,
          isApproximate: Boolean(cached.data.approximate),
          grade: cached.data.grade || (cached.data.approximate ? 'approximate' : 'exact'),
          source: cached.data.source || 'lrclib',
          durationDiff: cached.data.durationDiff || 0,
          captionsLabel: cached.data.captionsLabel,
          scriptPreference: pref,
          detectedScript,
        })
      }
      return
    }

    // 3. If offline and not in cache, do not attempt network fetch
    if (!isOnline()) {
      if (get().generationToken === token) {
        set({
          status: 'error',
          lines: [],
          plainText: 'Offline: internet chahiye',
        })
      }
      return
    }

    // 4. Fetch LRCLIB candidate pool
    const candidates = await fetchLyricsCandidatesPool(track)
    // The player may know more by now: the video's real length (setDuration) and the song's audio length.
    const live = usePlayerStore.getState().currentTrack
    const liveTrack: Track = live?.id === track.id ? { ...live, title: track.title, artist: track.artist } : track
    const effectiveDuration = playingDuration && playingDuration > 0 ? playingDuration : liveTrack.duration

    if (get().generationToken !== token || get().currentTrackId !== track.id) {
      return
    }

    if (candidates.length > 0) {
      const { candidate, grade, durationDiff, videoVersionNotice } = pickLyricsForPlayback(
        candidates,
        liveTrack,
        effectiveDuration,
        get().scriptPreference === 'roman'
      )

      if (candidate) {
        const isApprox = grade !== 'exact'
        let status: LyricsStatus = 'none'
        let lines: LyricLine[] = []
        let plainText: string | null = null

        if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 0) {
          lines = parseLrc(candidate.syncedLyrics)
          if (lines.length > 0) status = 'synced'
        }
        if (status === 'none' && candidate.plainLyrics && candidate.plainLyrics.trim().length > 0) {
          plainText = candidate.plainLyrics
            .split('\n')
            .map((l) => cleanMixedScriptLine(l))
            .join('\n')
          status = 'plain'
        }

        if (status !== 'none') {
          const resultData: LyricsData = {
            status: status as 'synced' | 'plain',
            lines,
            plainText: plainText || undefined,
            trackName: candidate.trackName || candidate.name,
            artistName: candidate.artistName,
            duration: candidate.duration,
            approximate: isApprox,
            grade,
            source: 'lrclib',
            durationDiff,
          }

          cache.set(trackKey, { data: resultData, accessedAt: Date.now() })
          saveCache(cache)

          const textSample = lines.map((l) => l.text).join(' ') || plainText || `${track.title} ${track.artist}`
          const { pref, detectedScript } = computeScriptPreferenceForText(textSample)

          set({
            status,
            lines,
            plainText,
            trackName: candidate.trackName || candidate.name || null,
            artistName: candidate.artistName || null,
            isApproximate: isApprox,
            grade,
            source: 'lrclib',
            durationDiff,
            cachedCandidates: candidates,
            lyricsDuration: candidate.duration || 0,
            videoVersionNotice,
            scriptPreference: pref,
            detectedScript,
          })

          if ((grade === 'mismatch' || videoVersionNotice) && useSettingsStore.getState().autoSwitchAudioOnMismatch) {
            if (liveTrack.resolvedFrom !== 'audio') {
              void usePlayerStore.getState().setAudioOnlyForCurrentTrack()
            }
          }
          return
        }
      }
    }

    // 4. Fallback to YouTube captions
    const videoId = track.youtubeVideoId || track.audioVideoId
    if (videoId) {
      try {
        const allowAuto = useSettingsStore.getState().allowAutoCaptions
        const captions = await fetchVideoCaptions(videoId, allowAuto)
        if (get().generationToken === token && get().currentTrackId === track.id && captions) {
          const capData: LyricsData = {
            status: 'synced',
            lines: captions.lines,
            plainText: captions.lines.map((l) => l.text).join('\n'),
            trackName: track.title,
            artistName: track.artist,
            duration: effectiveDuration,
            approximate: true,
            grade: 'approximate',
            source: 'captions',
            durationDiff: 0,
            captionsLabel: captions.label,
          }
          cache.set(trackKey, { data: capData, accessedAt: Date.now() })
          saveCache(cache)

          const textSample = captions.lines.map((l) => l.text).join(' ') || `${track.title} ${track.artist}`
          const { pref, detectedScript } = computeScriptPreferenceForText(textSample)

          set({
            status: 'synced',
            lines: captions.lines,
            plainText: capData.plainText || null,
            trackName: track.title,
            artistName: track.artist,
            isApproximate: true,
            grade: 'approximate',
            source: 'captions',
            durationDiff: 0,
            captionsLabel: captions.label,
            cachedCandidates: [],
            videoVersionNotice: false,
            scriptPreference: pref,
            detectedScript,
          })
          return
        }
      } catch {
        // Fall through to empty state
      }
    }

    // 5. Empty State
    if (get().generationToken === token && get().currentTrackId === track.id) {
      set({
        status: 'none',
        lines: [],
        plainText: null,
        trackName: null,
        artistName: null,
        isApproximate: false,
        grade: 'exact',
        source: 'lrclib',
        durationDiff: 0,
        cachedCandidates: [],
        lyricsDuration: 0,
        videoVersionNotice: false,
      })
    }
  },

  tryAutoCaptionsForCurrentTrack: async (track: Track) => {
    const videoId = track.youtubeVideoId || track.audioVideoId
    if (!videoId) return
    const token = ++generationCounter
    set({ status: 'loading', generationToken: token })
    try {
      const captions = await fetchVideoCaptions(videoId, true)
      if (get().generationToken === token && captions && captions.lines.length >= 3) {
        const textSample = captions.lines.map((l) => l.text).join(' ') || `${track.title} ${track.artist}`
        const { pref, detectedScript } = computeScriptPreferenceForText(textSample)
        const capData: LyricsData = {
          status: 'synced',
          lines: captions.lines,
          plainText: captions.lines.map((l) => l.text).join('\n'),
          trackName: track.title,
          artistName: track.artist,
          duration: track.duration,
          approximate: true,
          grade: 'approximate',
          source: 'captions',
          durationDiff: 0,
          captionsLabel: captions.label,
        }
        const cache = loadCache()
        cache.set(getTrackKey(track), { data: capData, accessedAt: Date.now() })
        saveCache(cache)
        set({
          status: 'synced',
          lines: captions.lines,
          plainText: capData.plainText || null,
          trackName: track.title,
          artistName: track.artist,
          isApproximate: true,
          grade: 'approximate',
          source: 'captions',
          durationDiff: 0,
          captionsLabel: captions.label,
          cachedCandidates: [],
          videoVersionNotice: false,
          scriptPreference: pref,
          detectedScript,
        })
        return
      }
    } catch {
      // Fall through to none
    }
    if (get().generationToken === token) {
      set({ status: 'none' })
    }
  },

  updatePlayingDuration: (duration: number) => {
    const state = get()
    if (duration <= 0 || !state.currentTrackId || state.source !== 'lrclib') return

    const track = usePlayerStore.getState().currentTrack
    if (!track || track.id !== state.currentTrackId) return

    if (state.cachedCandidates.length === 0) {
      // Lyrics restored from the cache: no pool to re-pick from, only the video-version verdict changes.
      const videoVersionNotice = cachedLyricsNeedVideoNotice(track, duration, state.status === 'synced', state.lyricsDuration)
      if (videoVersionNotice !== state.videoVersionNotice) set({ videoVersionNotice })
      return
    }

    const { candidate, grade, durationDiff, videoVersionNotice } = pickLyricsForPlayback(
      state.cachedCandidates,
      track,
      duration,
      state.scriptPreference === 'roman'
    )

    if (!candidate) return

    const isApprox = grade !== 'exact'
    let lines: LyricLine[] = []
    let plainText: string | null = null
    let status: LyricsStatus = 'none'

    if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 0) {
      lines = parseLrc(candidate.syncedLyrics)
      if (lines.length > 0) status = 'synced'
    }
    if (status === 'none' && candidate.plainLyrics && candidate.plainLyrics.trim().length > 0) {
      plainText = candidate.plainLyrics
        .split('\n')
        .map((l) => cleanMixedScriptLine(l))
        .join('\n')
      status = 'plain'
    }

    if (status !== 'none') {
      set({
        status,
        lines,
        plainText,
        trackName: candidate.trackName || candidate.name || null,
        artistName: candidate.artistName || null,
        grade,
        durationDiff,
        isApproximate: isApprox,
        lyricsDuration: candidate.duration || 0,
        videoVersionNotice,
      })

      if ((grade === 'mismatch' || videoVersionNotice) && useSettingsStore.getState().autoSwitchAudioOnMismatch) {
        if (track.resolvedFrom !== 'audio') {
          void usePlayerStore.getState().setAudioOnlyForCurrentTrack()
        }
      }
    }
  },

  applyCustomLyrics: (data: LyricsData) => {
    const { currentTrackId } = get()
    if (!currentTrackId) return
    const trackKey = `id:${currentTrackId}`
    const cache = loadCache()
    cache.set(trackKey, { data, accessedAt: Date.now() })
    saveCache(cache)

    set({
      status: data.status,
      lines: data.lines,
      plainText: data.plainText || null,
      trackName: data.trackName || null,
      artistName: data.artistName || null,
      isApproximate: Boolean(data.approximate),
      grade: data.grade || (data.approximate ? 'approximate' : 'exact'),
      source: data.source || 'lrclib',
      durationDiff: data.durationDiff || 0,
      captionsLabel: data.captionsLabel,
      lyricsDuration: data.duration || 0,
      videoVersionNotice: false,
    })
  },

  setUserOffset: (offset: number) => {
    const clamped = Math.max(-30, Math.min(30, Math.round(offset * 100) / 100))
    set({ userOffset: clamped })
    const { currentTrackId } = get()
    if (currentTrackId) {
      saveOffset(`id:${currentTrackId}`, clamped)
    }
  },

  adjustUserOffset: (delta: number) => {
    const current = get().userOffset
    get().setUserOffset(current + delta)
  },

  resetUserOffset: () => {
    get().setUserOffset(DEFAULT_VOCAL_LEAD_OFFSET)
  },

  setScriptPreference: (pref: 'original' | 'roman') => {
    const { detectedScript } = get()
    set({ scriptPreference: pref })
    if (detectedScript && detectedScript !== 'unknown' && detectedScript !== 'latin') {
      useSettingsStore.getState().setScriptOverride(detectedScript, pref)
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(SCRIPT_STORAGE_KEY, pref)
      } catch {
        // Ignore storage write error
      }
    }
  },

  savePastedLyricsForCurrentTrack: (text: string) => {
    const { currentTrackId } = get()
    if (!currentTrackId) return
    const data = savePastedLyrics(currentTrackId, text)
    if (data) {
      get().applyCustomLyrics(data)
    }
  },

  reset: () => {
    generationCounter++
    set({
      currentTrackId: null,
      status: 'idle',
      lines: [],
      plainText: null,
      trackName: null,
      artistName: null,
      userOffset: DEFAULT_VOCAL_LEAD_OFFSET,
      generationToken: generationCounter,
      isApproximate: false,
      grade: 'exact',
      source: 'lrclib',
      durationDiff: 0,
      cachedCandidates: [],
      lyricsDuration: 0,
      videoVersionNotice: false,
    })
  },
}))
