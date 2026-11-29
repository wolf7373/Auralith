/**
 * SPEC (Phase 1.5 device results): on mobile Chrome/Safari the YouTube iframe pauses when the screen locks; on
 * Brave and Firefox mobile it keeps playing; local audio files always do. The user is told once (this note).
 * Since 2026-11-29 (user decision) useBackgroundKeepAlive also runs a silent anchor + wake lock and resumes a
 * YouTube song the browser paused while hidden; Chrome may still stop it.
 */
export interface BrowserInfo {
  userAgent: string
  maxTouchPoints?: number
  platform?: string
  brave?: unknown
}

export function youTubeMayPauseOnLock(nav: BrowserInfo = navigator as unknown as BrowserInfo): boolean {
  const ua = nav.userAgent || ''
  const iPadOs = nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || iPadOs
  if (!mobile) return false
  if (/Firefox\/|FxiOS\//.test(ua)) return false
  if (nav.brave !== undefined || /Brave\//.test(ua)) return false
  return true
}

export const BACKGROUND_NOTE_KEY = 'auralith_background_note_dismissed'
export const BACKGROUND_NOTE_TEXT =
  'Screen lock hone par YouTube gaana Chrome mein ruk sakta hai. Chrome ⋮ menu → "Desktop site" on karo; gaana ruke to notification mein ▶ dabao. Ya Brave/Firefox ya apni local files use karo.'

// Dismissed state shared by every mounted note (Settings stays mounted under the Now Playing drawer on mobile).
const dismissListeners = new Set<() => void>()
let sessionDismissed = false
export function isBackgroundNoteDismissed(): boolean {
  if (sessionDismissed) return true
  try {
    return window.localStorage.getItem(BACKGROUND_NOTE_KEY) === '1'
  } catch {
    return false
  }
}
export function dismissBackgroundNote(): void {
  try {
    window.localStorage.setItem(BACKGROUND_NOTE_KEY, '1')
  } catch {
    sessionDismissed = true // storage blocked: hidden for this session only
  }
  dismissListeners.forEach((fn) => fn())
}
export function subscribeBackgroundNote(fn: () => void): () => void {
  dismissListeners.add(fn)
  return () => {
    dismissListeners.delete(fn)
  }
}
