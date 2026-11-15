import type { LyricLine } from './types'
import { cleanMixedScriptLine } from './scriptDetector'

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{2})(?:\.(\d{2,3}))?\]/g
const METADATA_TAG_REGEX = /^\[[a-zA-Z]+:[^\]]*\]/

/**
 * Parses raw LRC string content into sorted LyricLine array.
 * Supports [mm:ss.xx] and [mm:ss.xxx] formats and multi-timestamp lines.
 * Ignores empty lines and standard metadata tags ([ar:], [ti:], [al:], etc.).
 */
export function parseLrc(lrcContent: string): LyricLine[] {
  if (!lrcContent || typeof lrcContent !== 'string') return []

  const lines = lrcContent.split(/\r?\n/)
  const result: LyricLine[] = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue

    // Ignore metadata tags like [ti:Title], [ar:Artist], etc.
    if (METADATA_TAG_REGEX.test(trimmed)) continue

    // Match all timestamps on this line
    const timestamps: number[] = []
    let match: RegExpExecArray | null
    TIMESTAMP_REGEX.lastIndex = 0

    while ((match = TIMESTAMP_REGEX.exec(trimmed)) !== null) {
      const minutes = parseInt(match[1] || '0', 10)
      const seconds = parseInt(match[2] || '0', 10)
      const fractionalRaw = match[3] || '0'
      const fraction =
        fractionalRaw.length === 3
          ? parseInt(fractionalRaw, 10) / 1000
          : parseInt(fractionalRaw, 10) / 100

      const totalSeconds = minutes * 60 + seconds + fraction
      timestamps.push(totalSeconds)
    }

    if (timestamps.length === 0) continue

    // The text is the line stripped of all timestamps
    const rawText = trimmed.replace(TIMESTAMP_REGEX, '').trim()
    const text = cleanMixedScriptLine(rawText)
    if (!text) continue

    for (const time of timestamps) {
      result.push({ time, text })
    }
  }

  // Sort ascending by timestamp
  result.sort((a, b) => a.time - b.time)
  return result
}

/**
 * Binary search to find the active lyric line index for a given playback time.
 * Returns -1 if the time is before the first lyric line.
 * Complexity: O(log n).
 */
export function findActiveLyricIndex(
  lines: LyricLine[],
  currentTime: number,
  offset = 0
): number {
  if (!lines || lines.length === 0 || !lines[0]) return -1

  const targetTime = currentTime + offset
  if (targetTime < lines[0].time) return -1

  let low = 0
  let high = lines.length - 1
  let bestIndex = -1

  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const line = lines[mid]
    if (!line) break

    if (line.time <= targetTime) {
      bestIndex = mid
      low = mid + 1 // try to find a later line that also starts <= targetTime
    } else {
      high = mid - 1
    }
  }

  return bestIndex
}
