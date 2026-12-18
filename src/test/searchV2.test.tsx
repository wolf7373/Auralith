import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, afterEach, onTestFinished } from 'vitest'
import { VirtualRows } from '../components/views/VirtualRows'
import { FilterChips } from '../components/views/FilterChips'
import { SearchView } from '../components/views/SearchView'
import { SearchResultsList } from '../components/views/SearchResultsList'
import { useState } from 'react'

const rows = Array.from({ length: 100 }, (_, i) => `Song ${i}`)
const list = <VirtualRows items={rows} keyOf={(r) => r} renderRow={(r) => <p>{r}</p>} />

function Chips() {
  const [v, setV] = useState<'all' | 'youtube' | 'local'>('all')
  return (
    <FilterChips
      label="Search in"
      value={v}
      onChange={setV}
      options={[
        { id: 'all', label: 'All' },
        { id: 'youtube', label: 'Online' },
        { id: 'local', label: 'My files', count: 4 },
      ]}
    />
  )
}

describe('Search v2', () => {
  afterEach(cleanup)

  it('long lists: inside the page scroller only a window of rows is mounted, the full height is kept', () => {
    // jsdom has no layout: give the page scroller a 600 px viewport, as a phone would.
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
    const { container } = render(<main style={{ height: 600, overflowY: 'auto' }}>{list}</main>)
    const mounted = screen.queryAllByText(/^Song \d+$/)
    expect(mounted.length).toBeGreaterThan(0)
    expect(mounted.length).toBeLessThan(30)
    // 100 rows of 74 px with 8 px gaps between them.
    expect((container.querySelector('main .relative') as HTMLElement).style.height).toBe(`${100 * 74 + 99 * 8}px`)
  })

  it('long lists: with no page scroller (bare render) every row is drawn', () => {
    render(list)
    expect(screen.getAllByText(/^Song \d+$/)).toHaveLength(100)
  })

  it('filter pills: one chalk highlight, it moves to the pill you pick', () => {
    const { container } = render(<Chips />)
    const pressed = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true')
    expect(pressed().map((b) => b.textContent)).toEqual(['All'])
    expect(container.querySelectorAll('span.absolute.inset-0')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /^Online/ }))
    expect(pressed().map((b) => b.textContent)).toEqual(['Online'])
    expect(screen.getByRole('button', { name: /^Online/ }).querySelector('span.absolute.inset-0')).not.toBeNull()
    expect(container.querySelectorAll('span.absolute.inset-0')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^My files/ })).toHaveTextContent('My files4')
  })

  it('page title is set big, and the field keeps its search hint', () => {
    render(<SearchView />)
    expect(screen.getByRole('heading', { level: 1, name: 'Search' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Search tracks/i)).toHaveAttribute('enterkeyhint', 'search')
  })

  it('shows subtle empty-state hint when search history is empty and hides it when typing', () => {
    localStorage.removeItem('again_gain_search_history_v1')
    render(<SearchView />)
    expect(screen.getByText('Search a song, artist, or paste a link')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Search tracks/i), { target: { value: 'a' } })
    expect(screen.queryByText('Search a song, artist, or paste a link')).toBeNull()
  })

  it('shows "Online results" instead of provider/YouTube names under SearchResultsList', () => {
    render(
      <SearchResultsList
        results={[
          {
            id: 'yt-1',
            title: 'Test Track',
            artist: 'Test Artist',
            duration: 180,
            sourceType: 'youtube',
            youtubeVideoId: 'dQw4w9WgXcQ',
            createdAt: 1,
          },
        ]}
        provider="piped (https://piped.example)"
        onPlayIndex={() => {}}
        onAddToQueue={() => {}}
        onPlayNext={() => {}}
      />,
    )
    expect(screen.getByText('Online results')).toBeInTheDocument()
    expect(screen.queryByText(/piped|YouTube/i)).toBeNull()
  })
})
