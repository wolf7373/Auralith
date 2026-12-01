import { render, renderHook, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { describe, it, expect, afterEach, vi, onTestFinished } from 'vitest'
import { SwipeStack, type StackCard } from '../components/library/SwipeStack'
import { PlaylistGallery } from '../components/library/PlaylistGallery'
import { HistoryList } from '../components/library/HistoryList'
import { CountUp } from '../components/library/CountUp'
import { useArrowKeySkip } from '../hooks/useArrowKeySkip'
import { useLibraryStore } from '../stores/libraryStore'
import type { Playlist, TrackSnapshot } from '../stores/libraryTypes'
import type { Track } from '../types'

const track = (id: string, title: string): Track => ({ id, title, artist: 'Arijit Singh', duration: 200, sourceType: 'youtube', youtubeVideoId: id, createdAt: 0 })
const snap = (id: string, title: string): TrackSnapshot => ({ id, title, artist: 'Arijit Singh', duration: 240, youtubeVideoId: id, source: 'youtube', createdAt: 0, updatedAt: 0 })
const playlist = (i: number): Playlist => ({ id: `p${i}`, name: `Mix ${i}`, trackIds: [], tracks: [], createdAt: 0, updatedAt: 0 })

/** jsdom has no layout: give the page scroller a 600 px viewport, as a phone would. */
function phoneViewport() {
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')
  Object.defineProperty(Element.prototype, 'clientHeight', {
    configurable: true,
    get() {
      return (this as Element).tagName === 'MAIN' ? 600 : 0
    },
  })
  onTestFinished(() => {
    if (original) Object.defineProperty(Element.prototype, 'clientHeight', original)
  })
}

describe('Library v2', () => {
  afterEach(cleanup)

  it('pile: only the top card can be reached; arrow keys send it to the back and bring it again; a tap plays it', () => {
    const plays: string[] = []
    const cards: StackCard[] = ['Kesariya', 'Tum Hi Ho', 'Lag Ja Gale'].map((t, i) => ({ track: track(`t${i}`, t), onPlay: () => plays.push(t) }))
    render(<SwipeStack cards={cards} empty={<p>empty</p>} />)
    const top = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(top()).toEqual(['Play Kesariya'])
    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowRight' })
    expect(top()).toEqual(['Play Tum Hi Ho'])
    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowLeft' })
    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowLeft' })
    expect(top()).toEqual(['Play Lag Ja Gale'])
    fireEvent.click(screen.getByRole('button'))
    expect(plays).toEqual(['Lag Ja Gale'])
  })

  it('pile: after an arrow key the new top card has the focus, so the next arrow key works too', () => {
    const cards: StackCard[] = ['Kesariya', 'Tum Hi Ho', 'Lag Ja Gale'].map((t, i) => ({ track: track(`t${i}`, t), onPlay: () => {} }))
    render(<SwipeStack cards={cards} empty={<p>empty</p>} />)
    screen.getByRole('button').focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAttribute('aria-label', 'Play Tum Hi Ho')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAttribute('aria-label', 'Play Lag Ja Gale')
  })

  it('arrow-key skip leaves sliders, Alt+arrow and keys a pile already used alone', () => {
    const next = vi.fn()
    renderHook(() => useArrowKeySkip(() => {}, next))
    const slider = document.createElement('div')
    slider.setAttribute('role', 'slider')
    document.body.append(slider)
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    fireEvent.keyDown(document.body, { key: 'ArrowRight', altKey: true })
    const used = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    used.preventDefault()
    document.body.dispatchEvent(used)
    expect(next).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(next).toHaveBeenCalledTimes(1)
    slider.remove()
  })

  it('pile: with nothing in it, the empty card shows instead', () => {
    render(<SwipeStack cards={[]} empty={<button type="button">Add your own files</button>} />)
    expect(screen.getByRole('button', { name: 'Add your own files' })).toBeInTheDocument()
  })

  it('playlist wall: top 8 playlists, a New playlist card, then "All N" which opens the full list', () => {
    const onSeeAll = vi.fn()
    const onCreate = vi.fn()
    render(<PlaylistGallery playlists={Array.from({ length: 10 }, (_, i) => playlist(i))} onCreate={onCreate} onSeeAll={onSeeAll} />)
    expect(screen.getAllByRole('button', { name: /^Mix \d/ })).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: /New playlist/ }))
    fireEvent.click(screen.getByRole('button', { name: /All 10/ }))
    expect(onCreate).toHaveBeenCalledTimes(1)
    expect(onSeeAll).toHaveBeenCalledTimes(1)
  })

  it('history: inside the page scroller a long history mounts only a window, day headings included, full height kept', () => {
    phoneViewport()
    const now = Date.now()
    useLibraryStore.setState({ history: Array.from({ length: 200 }, (_, i) => ({ track: snap(`h${i}`, `Song ${i}`), playedAt: now - i * 60_000 })) })
    const { container } = render(
      <main style={{ height: 600, overflowY: 'auto' }}>
        <HistoryList />
      </main>,
    )
    const mounted = screen.getAllByRole('button', { name: /^Play Song/ })
    expect(mounted.length).toBeGreaterThan(0)
    expect(mounted.length).toBeLessThan(30)
    const days = new Set(Array.from({ length: 200 }, (_, i) => new Date(now - i * 60_000).toDateString())).size
    // Each day: one 52 px heading; each play: one 66 px row; 8 px between all of them.
    const items = 200 + days
    expect((container.querySelector('main .relative') as HTMLElement).style.height).toBe(`${days * 52 + 200 * 66 + (items - 1) * 8}px`)
    expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(/^(Today|Yesterday)/)
  })

  it('count up: the number lands on the real value', async () => {
    const { container } = render(<CountUp value={84.2} decimals={1} />)
    await waitFor(() => expect(container.textContent).toBe('84.2'), { timeout: 3000 })
  })
})
