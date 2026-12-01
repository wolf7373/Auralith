export type PlaybackEventType =
  | 'track_start'
  | 'resolve_start'
  | 'resolve_end'
  | 'resolve_retry'
  | 'provider_error'
  | 'adapter_load'
  | 'yt_state'
  | 'yt_error'
  | 'watchdog_fire'
  | 'skip'
  | 'autoplay_blocked'
  | 'offline'
  | 'radio'

export interface PlaybackLogEvent {
  timestamp: number
  type: PlaybackEventType
  trackId?: string
  trackTitle?: string
  details?: Record<string, unknown> | string
}

const MEMORY_LIMIT = 200
const STORAGE_LIMIT = 50
const STORAGE_KEY = 'again-gain-playback-debug-log'

const inMemoryBuffer: PlaybackLogEvent[] = []

function loadFromStorage(): PlaybackLogEvent[] {
  if (typeof window === 'undefined' || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// Hydrate on load
if (typeof window !== 'undefined') {
  const initial = loadFromStorage()
  inMemoryBuffer.push(...initial)
}

function persistToStorage(): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const last50 = inMemoryBuffer.slice(-STORAGE_LIMIT)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(last50))
  } catch {
    // Storage quota or disabled fallback
  }
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null

export function logPlaybackEvent(
  type: PlaybackEventType,
  trackInfo?: { id?: string; title?: string },
  details?: Record<string, unknown> | string
): void {
  const event: PlaybackLogEvent = {
    timestamp: Date.now(),
    type,
    trackId: trackInfo?.id,
    trackTitle: trackInfo?.title,
    details,
  }

  inMemoryBuffer.push(event)
  if (inMemoryBuffer.length > MEMORY_LIMIT) {
    inMemoryBuffer.shift()
  }

  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(persistToStorage, 300)
}

export function getPlaybackLogs(): PlaybackLogEvent[] {
  return [...inMemoryBuffer]
}

export function clearPlaybackLogs(): void {
  inMemoryBuffer.length = 0
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch (err) {
      void err
    }
  }
}

export function exportPlaybackLogsText(): string {
  if (inMemoryBuffer.length === 0) {
    return 'No playback events recorded.'
  }

  return inMemoryBuffer
    .map((e) => {
      const time = new Date(e.timestamp).toISOString()
      const title = e.trackTitle ? ` [${e.trackTitle}]` : ''
      const details = e.details ? ` - ${typeof e.details === 'string' ? e.details : JSON.stringify(e.details)}` : ''
      return `[${time}] ${e.type}${title}${details}`
    })
    .join('\n')
}

