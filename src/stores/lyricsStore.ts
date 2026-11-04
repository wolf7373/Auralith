import { create } from 'zustand'
import type { Track } from '../types'
import {
  type LyricLine,
  type LyricsStatus,
  type LyricsData,
  fetchLyricsFromLrclib,
} from '../services/lyrics'

const LYRICS_CACHE_KEY = 'again-gain-lyrics-cache-v1'
const LYRICS_OFFSETS_KEY = 'again-gain-lyrics-offsets-v1'
const MAX_CACHE_ENTRIES = 200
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

  // Actions
  fetchLyricsForTrack: (track: Track | null) => Promise<void>
  applyCustomLyrics: (data: LyricsData) => void
  setUserOffset: (offset: number) => void
  adjustUserOffset: (delta: number) => void
  resetUserOffset: () => void
  reset: () => void
}

function getTrackKey(track: Track): string {
  if (track.audioVideoId) return `audio:${track.audioVideoId}`
  if (track.id) return `id:${track.id}`
  return `meta:${track.title}::${track.artist}`.toLowerCase()
}

// In-memory cache copies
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

function saveCache(cache: Map<string, { data: LyricsData; accessedAt: number }>) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    // Enforce LRU eviction if size > MAX_CACHE_ENTRIES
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

function saveOffset(trackKey: string, offset: number) {
  const offsets = loadOffsets()
  offsets.set(trackKey, offset)
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const obj: Record<string, number> = {}
    for (const [k, v] of offsets.entries()) {
      obj[k] = v
    }
    window.localStorage.setItem(LYRICS_OFFSETS_KEY, JSON.stringify(obj))
  } catch {
    // Ignore storage write error
  }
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

  fetchLyricsForTrack: async (track: Track | null) => {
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

    // Set immediate loading and reset lines to prevent stale display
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
    })

    // Check LRU Cache
    const cache = loadCache()
    const cached = cache.get(trackKey)
    if (cached) {
      cached.accessedAt = Date.now()
      saveCache(cache)
      if (get().generationToken === token) {
        set({
          status: cached.data.status,
          lines: cached.data.lines,
          plainText: cached.data.plainText || null,
          trackName: cached.data.trackName || null,
          artistName: cached.data.artistName || null,
          isApproximate: Boolean(cached.data.approximate),
        })
      }
      return
    }

    // Fetch from LRCLIB service
    const data = await fetchLyricsFromLrclib(track)

    // Stale response guard
    if (get().generationToken !== token || get().currentTrackId !== track.id) {
      return
    }

    // Save to cache
    cache.set(trackKey, { data, accessedAt: Date.now() })
    saveCache(cache)

    set({
      status: data.status,
      lines: data.lines,
      plainText: data.plainText || null,
      trackName: data.trackName || null,
      artistName: data.artistName || null,
      isApproximate: Boolean(data.approximate),
    })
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
    })
  },

  setUserOffset: (offset: number) => {
    // Clamped +-30s as per specification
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
    })
  },
}))
