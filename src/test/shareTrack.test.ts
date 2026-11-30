import { describe, it, expect, vi, afterEach } from 'vitest'
import type { Track } from '../types'
import { buildShareData, shareTrack } from '../utils/shareTrack'

const yt: Track = {
  id: 'yt:abc123',
  title: 'Kesariya',
  artist: 'Arijit Singh - Topic',
  duration: 268,
  sourceType: 'youtube',
  youtubeVideoId: 'abc123',
  createdAt: 0,
}
const local: Track = { id: 'local:7', title: 'Home Demo', artist: 'Me', duration: 90, sourceType: 'local', createdAt: 0 }

const nav = navigator as unknown as { share?: unknown; clipboard?: unknown }
const original = { share: nav.share, clipboard: nav.clipboard }

afterEach(() => {
  Object.defineProperty(navigator, 'share', { value: original.share, configurable: true, writable: true })
  Object.defineProperty(navigator, 'clipboard', { value: original.clipboard, configurable: true, writable: true })
})

describe('shareTrack', () => {
  it('YouTube songs share the watch link, local files only the song name', () => {
    expect(buildShareData(yt).url).toBe('https://www.youtube.com/watch?v=abc123')
    expect(buildShareData(yt).text).toContain('Kesariya')
    expect(buildShareData(local)).toEqual({ title: 'Home Demo', text: 'Home Demo – Me' })
  })

  it('uses the share sheet when there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true })
    expect(await shareTrack(yt)).toBe('shared')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://www.youtube.com/watch?v=abc123' }))
  })

  it('a closed share sheet is not an error and copies nothing', async () => {
    const writeText = vi.fn()
    Object.defineProperty(navigator, 'share', { value: vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')), configurable: true, writable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true, writable: true })
    expect(await shareTrack(yt)).toBe('cancelled')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('without a share sheet it copies the link (YouTube) or the name (local)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true, writable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true, writable: true })
    expect(await shareTrack(yt)).toBe('copied')
    expect(await shareTrack(local)).toBe('copied')
    expect(writeText.mock.calls).toEqual([['https://www.youtube.com/watch?v=abc123'], ['Home Demo – Me']])
  })
})
