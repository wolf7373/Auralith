import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useClipVideoToDrawer, clipPathFor } from '../hooks/useClipVideoToDrawer'

const box = (top: number, height: number, left = 37, width = 316) =>
  ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top, toJSON: () => {} }) as DOMRect

// Mobile drawer at 390x844 as the round 9 browser run measured it: drawer content from y=204; the video anchor
// (316x177) at y=360 unscrolled, y=240 at 120px and y=60 at 300px (144px above the drawer's top edge).
function mountDrawer() {
  const container = document.createElement('div')
  container.id = 'yt-player-container'
  const drawer = document.createElement('div')
  drawer.setAttribute('data-vaul-drawer', '')
  drawer.style.overflow = 'hidden'
  const scrollArea = document.createElement('div')
  scrollArea.style.overflowY = 'auto'
  const anchor = document.createElement('div')
  anchor.id = 'video-nowplaying-anchor'
  scrollArea.appendChild(anchor)
  drawer.appendChild(scrollArea)
  document.body.append(container, drawer)
  let anchorTop = 360
  vi.spyOn(drawer, 'getBoundingClientRect').mockImplementation(() => box(204, 640, 0, 390))
  vi.spyOn(scrollArea, 'getBoundingClientRect').mockImplementation(() => box(229, 583, 16, 358))
  vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => box(anchorTop, 177))
  return { container, drawer, scrollArea, setAnchorTop: (t: number) => (anchorTop = t) }
}

describe('video clipped to the mobile drawer (round 9)', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('cuts only what lies outside the drawer\'s visible area', () => {
    const area = { top: 229, right: 374, bottom: 812, left: 16 }
    expect(clipPathFor(box(360, 177), area)).toBe('')
    expect(clipPathFor(box(60, 177), area)).toBe('inset(169px 0px 0px 0px round 16px)')
    expect(clipPathFor(box(700, 177), area)).toBe('inset(0px 0px 65px 0px round 16px)')
  })

  it('scroll 0 / 120 / 300px: the container never shows above the drawer; unclipped on unmount', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const { container, scrollArea, setAnchorTop } = mountDrawer()
    const { unmount } = renderHook(() => useClipVideoToDrawer(true))
    expect(container.style.clipPath).toBe('')

    for (const [top, clip] of [[240, ''], [60, 'inset(169px 0px 0px 0px round 16px)'], [360, '']] as const) {
      setAnchorTop(top)
      scrollArea.dispatchEvent(new Event('scroll')) // does not bubble: caught in the capture phase
      await vi.advanceTimersByTimeAsync(16)
      expect(container.style.clipPath).toBe(clip)
    }

    setAnchorTop(60)
    scrollArea.dispatchEvent(new Event('scroll'))
    await vi.advanceTimersByTimeAsync(16)
    unmount()
    expect(container.style.clipPath).toBe('')
  })

  it('desktop (anchor not in a drawer): no clip-path, even when the anchor is scrolled off', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const container = document.createElement('div')
    container.id = 'yt-player-container'
    const main = document.createElement('main')
    main.style.overflowY = 'auto'
    const anchor = document.createElement('div')
    anchor.id = 'video-nowplaying-anchor'
    main.appendChild(anchor)
    document.body.append(container, main)
    vi.spyOn(main, 'getBoundingClientRect').mockReturnValue(box(64, 600, 240, 950))
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(box(-100, 360, 300, 640))
    renderHook(() => useClipVideoToDrawer(true))
    main.dispatchEvent(new Event('scroll'))
    await vi.advanceTimersByTimeAsync(16)
    expect(container.style.clipPath).toBe('')
  })
})
