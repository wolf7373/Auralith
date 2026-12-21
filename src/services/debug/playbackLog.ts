export type PlaybackEventType =
  | 'track_start'
  | 'track_end'
  | 'resolve_start'
  | 'resolve_end'
  | 'resolve_fail'
  | 'resolve_retry'
  | 'provider_error'
  | 'adapter_load'
  | 'yt_state'
  | 'yt_error'
  | 'watchdog_fire'
  | 'skip'
  | 'playback_stopped'
  | 'autoplay_blocked'
  | 'offline'
  | 'online'
  | 'visibility'
  | 'lifecycle'
  | 'radio'

export type TabVisibility = 'visible' | 'hidden'

export interface PlaybackLogEvent {
  timestamp: number
  time: string
  visibility: TabVisibility
  type: PlaybackEventType
  trackId?: string
  trackTitle?: string
  details?: Record<string, unknown> | string
}

export const PLAYBACK_LOG_LIMIT = 50
const SESSION_KEY = 'again-gain-playback-debug-session-v1'
const LEGACY_LOCAL_KEY = 'again-gain-playback-debug-log'

const inMemoryBuffer: PlaybackLogEvent[] = []
const listeners = new Set<() => void>()
let enabled = false

const formatHms = (ms: number): string => {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const currentVisibility = (): TabVisibility =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'hidden' : 'visible'

const sanitizeText = (raw: string): string => raw.replace(/https?:\/\/\S+/gi, '[url]')

function readInitialEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false
    const raw = window.localStorage.getItem('again-gain-settings')
    if (!raw) return false
    const parsed = JSON.parse(raw) as { state?: { playbackLogEnabled?: boolean } }
    return Boolean(parsed?.state?.playbackLogEnabled)
  } catch {
    return false
  }
}

function loadFromSession(): PlaybackLogEvent[] {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return []
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(-PLAYBACK_LOG_LIMIT) : []
  } catch {
    return []
  }
}

function persistToSession(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    if (!enabled) {
      window.sessionStorage.removeItem(SESSION_KEY)
      return
    }
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(inMemoryBuffer.slice(-PLAYBACK_LOG_LIMIT)))
  } catch {
    // Ignore storage quota or disabled sessionStorage
  }
}

function notifyListeners(): void {
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  enabled = readInitialEnabled()
  if (enabled) inMemoryBuffer.push(...loadFromSession())
}

export function isPlaybackLogEnabled(): boolean {
  return enabled
}

export function setPlaybackLogEnabled(next: boolean): void {
  enabled = next
  if (!next) {
    clearPlaybackLogs()
  } else {
    persistToSession()
    notifyListeners()
  }
}

export function subscribePlaybackLog(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function logPlaybackEvent(
  type: PlaybackEventType,
  trackInfo?: { id?: string; title?: string },
  details?: Record<string, unknown> | string,
): void {
  if (!enabled) return
  const now = Date.now()
  inMemoryBuffer.push({
    timestamp: now,
    time: formatHms(now),
    visibility: currentVisibility(),
    type,
    trackId: trackInfo?.id,
    trackTitle: trackInfo?.title,
    details,
  })
  if (inMemoryBuffer.length > PLAYBACK_LOG_LIMIT) inMemoryBuffer.shift()
  persistToSession()
  notifyListeners()
}

export function getPlaybackLogs(): PlaybackLogEvent[] {
  return [...inMemoryBuffer]
}

export function clearPlaybackLogs(): void {
  inMemoryBuffer.length = 0
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_KEY)
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LEGACY_LOCAL_KEY)
    }
  } catch {
    // Ignore
  }
  notifyListeners()
}

export function exportPlaybackLogsText(): string {
  if (inMemoryBuffer.length === 0) return 'No playback events recorded.'
  return inMemoryBuffer
    .map((e) => {
      const time = e.time || formatHms(e.timestamp)
      const vis = e.visibility || 'visible'
      const title = e.trackTitle ? ` [${e.trackTitle}]` : ''
      const rawDetails = e.details ? (typeof e.details === 'string' ? e.details : JSON.stringify(e.details)) : ''
      const details = rawDetails ? ` - ${sanitizeText(rawDetails)}` : ''
      return `[${time}] [${vis}] ${e.type}${title}${details}`
    })
    .join('\n')
}
