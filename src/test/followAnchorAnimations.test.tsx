import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useRepositionVideo } from '../hooks/useRepositionVideo'
import { useFollowAnchorAnimations } from '../hooks/useFollowAnchorAnimations'

const rectAt = (top: number) => ({ top, left: 37, width: 316, height: 177, bottom: top + 177, right: 353, x: 37, y: top, toJSON: () => {} })

describe('video follows the drawer slide-up (round 8, 390x844)', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('a CSS animation moving the anchor (no DOM mutation) moves the video with it', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    const container = document.createElement('div')
    container.id = 'yt-player-container'
    const drawer = document.createElement('div')
    const anchor = document.createElement('div')
    anchor.id = 'video-nowplaying-anchor'
    let top = 1001 // where the slide-up starts: below the 844px viewport
    vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => rectAt(top))
    drawer.appendChild(anchor)
    document.body.append(container, drawer)
    const onWindowScroll = vi.fn() // search paging listens like this: it must not be woken
    window.addEventListener('scroll', onWindowScroll)

    renderHook(() => {
      useRepositionVideo(undefined, true)
      useFollowAnchorAnimations(true)
    })
    expect(container.style.top).toBe('1001px')

    drawer.dispatchEvent(new Event('animationstart', { bubbles: true }))
    for (const t of [751, 458, 360]) {
      top = t
      await vi.advanceTimersByTimeAsync(32) // our frame sends the event, useRepositionVideo writes on its next frame
      expect(container.style.top).toBe(`${t}px`)
    }
    expect(container.style.width).toBe('316px')

    // A hover transition elsewhere does not start the loop.
    const other = document.createElement('button')
    document.body.appendChild(other) // (a DOM mutation: useRepositionVideo re-reads here, before the anchor moves)
    await vi.advanceTimersByTimeAsync(1100)
    top = 300
    other.dispatchEvent(new Event('transitionrun', { bubbles: true }))
    await vi.advanceTimersByTimeAsync(50)
    expect(container.style.top).toBe('360px')
    expect(onWindowScroll).not.toHaveBeenCalled()
    window.removeEventListener('scroll', onWindowScroll)
  })
})
