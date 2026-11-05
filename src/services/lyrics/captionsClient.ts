import type { LyricLine } from './types'
import { getSearchInstances } from '../search/instances'
import { proxifyUrl } from '../search/proxyUrl'

function parseVttTimeToSeconds(timeStr: string): number {
  if (!timeStr) return 0
  const parts = timeStr.trim().replace(',', '.').split(':')
  if (parts.length === 3) {
    const hours = parseFloat(parts[0] ?? '0') || 0
    const mins = parseFloat(parts[1] ?? '0') || 0
    const secs = parseFloat(parts[2] ?? '0') || 0
    return hours * 3600 + mins * 60 + secs
  }
  if (parts.length === 2) {
    const mins = parseFloat(parts[0] ?? '0') || 0
    const secs = parseFloat(parts[1] ?? '0') || 0
    return mins * 60 + secs
  }
  return 0
}

export function parseVttText(vtt: string): LyricLine[] {
  const lines: LyricLine[] = []
  const blocks = vtt.split(/\r?\n\r?\n/)

  for (const block of blocks) {
    const cleanBlock = block.trim()
    if (!cleanBlock || cleanBlock.startsWith('WEBVTT') || cleanBlock.startsWith('Kind:') || cleanBlock.startsWith('Language:')) {
      continue
    }

    const blockLines = cleanBlock.split(/\r?\n/)
    let timeLineIdx = -1

    for (let i = 0; i < blockLines.length; i++) {
      const cur = blockLines[i]
      if (cur && cur.includes('-->')) {
        timeLineIdx = i
        break
      }
    }

    if (timeLineIdx === -1) continue

    const timeLine = blockLines[timeLineIdx]
    if (!timeLine) continue
    const parts = timeLine.split('-->')
    const startStr = parts[0] ? parts[0].trim() : ''
    const time = parseVttTimeToSeconds(startStr)

    const rawText = blockLines.slice(timeLineIdx + 1).join(' ')
    // Strip inline timestamp tags <00:00:19.480>, class tags <c>...</c>, etc.
    const text = rawText
      .replace(/<[^>]+>/g, '')
      .replace(/\[(?:music|संगीत|applause|cheering)\]/gi, '')
      .trim()

    if (text && text.length > 0) {
      // Deduplicate if identical timestamp or consecutive repeat
      const lastLine = lines[lines.length - 1]
      if (lastLine && lastLine.time === time) {
        lastLine.text = text
      } else {
        lines.push({ time, text })
      }
    }
  }

  return lines
}

export async function fetchVideoCaptions(
  videoId: string,
  timeoutMs = 4000
): Promise<{ lines: LyricLine[]; label: string } | null> {
  if (!videoId) return null

  const invidious = getSearchInstances().filter((i) => i.type === 'invidious').map((i) => i.url)

  for (const base of invidious) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const url = proxifyUrl(`${base}/api/v1/captions/${videoId}`)
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      clearTimeout(timer)
      if (!res.ok) continue
      const data = await res.json()
      const captions = data?.captions
      if (!Array.isArray(captions) || captions.length === 0) continue

      // Prefer non-auto if possible, or any available caption
      const cap = captions[0]
      const capUrl = cap.url.startsWith('http') ? cap.url : `${base}${cap.url}`

      const vttRes = await fetch(proxifyUrl(capUrl))
      if (!vttRes.ok) continue
      const vttText = await vttRes.text()
      const lines = parseVttText(vttText)
      if (lines.length >= 3) {
        return {
          lines,
          label: 'Captions (auto, galat ho sakte hain)',
        }
      }
    } catch {
      clearTimeout(timer)
    }
  }

  return null
}

