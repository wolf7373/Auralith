import type { LyricsData } from './types'
import { parseLrc } from './lrcParser'

const PASTED_LYRICS_STORAGE_KEY = 'again-gain-pasted-lyrics'

function getPastedStore(): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) return {}
  try {
    const raw = window.localStorage.getItem(PASTED_LYRICS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed as Record<string, string>
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return {}
}

export function getPastedLyrics(trackId: string): LyricsData | null {
  if (!trackId) return null
  const store = getPastedStore()
  const text = store[trackId]
  if (!text || !text.trim()) return null

  // Check if it's LRC format
  const hasTimestamps = /\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/.test(text)
  if (hasTimestamps) {
    const lines = parseLrc(text)
    if (lines.length > 0) {
      return {
        status: 'synced',
        lines,
        plainText: text,
        source: 'pasted',
        grade: 'exact',
        durationDiff: 0,
        approximate: false,
      }
    }
  }

  return {
    status: 'plain',
    lines: [],
    plainText: text.trim(),
    source: 'pasted',
    grade: 'exact',
    durationDiff: 0,
    approximate: false,
  }
}

export function savePastedLyrics(trackId: string, text: string): LyricsData | null {
  if (!trackId || !text.trim()) return null
  if (typeof window === 'undefined' || !window.localStorage) return null

  try {
    const store = getPastedStore()
    store[trackId] = text.trim()
    window.localStorage.setItem(PASTED_LYRICS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage write error
  }

  return getPastedLyrics(trackId)
}

export function deletePastedLyrics(trackId: string): void {
  if (!trackId || typeof window === 'undefined' || !window.localStorage) return
  try {
    const store = getPastedStore()
    delete store[trackId]
    window.localStorage.setItem(PASTED_LYRICS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage write error
  }
}

