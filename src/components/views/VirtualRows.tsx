import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'

interface VirtualRowsProps<T> {
  items: T[]
  keyOf: (item: T, index: number) => string
  renderRow: (item: T, index: number) => ReactNode
  /** Row to bring into view when it changes (the playing song), unless the list was scrolled in the last 4 s. */
  followIndex?: number
  /** Row height in px without the gap. The result cards are a fixed 72 px. */
  rowHeight?: number
  gap?: number
}

/**
 * Long lists (search results, saved files): only the rows near the screen are mounted. The page's own scroller
 * (`main`) drives it. Without one (a bare render, e.g. in tests) every row is drawn as a plain list.
 */
export function VirtualRows<T>(props: VirtualRowsProps<T>) {
  const ref = useRef<HTMLDivElement>(null)
  const [scroller, setScroller] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setScroller(ref.current?.closest<HTMLElement>('main') ?? null), [])
  const { items, keyOf, renderRow, gap = 8 } = props
  return (
    <div ref={ref}>
      {scroller ? (
        <Virtual {...props} scroller={scroller} />
      ) : (
        <div className="flex flex-col" style={{ gap }}>
          {items.map((item, i) => (
            <div key={keyOf(item, i)}>{renderRow(item, i)}</div>
          ))}
        </div>
      )}
    </div>
  )
}

function Virtual<T>({ items, keyOf, renderRow, followIndex = -1, rowHeight = 72, gap = 8, scroller }: VirtualRowsProps<T> & { scroller: HTMLElement }) {
  const listRef = useRef<HTMLDivElement>(null)
  const [margin, setMargin] = useState(0)
  const scrolledAt = useRef(0)

  // Where the list starts inside the scroller. Content above it (header, file preview, banners) can grow or shrink,
  // so it is measured again whenever the page content changes size.
  useLayoutEffect(() => {
    const measure = () => {
      const el = listRef.current
      if (!el) return
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
      setMargin((m) => (Math.abs(top - m) > 1 ? top : m))
    }
    measure()
    const ro = new ResizeObserver(measure)
    for (const child of Array.from(scroller.children)) ro.observe(child)
    return () => ro.disconnect()
  }, [scroller, items.length])

  const v = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller,
    estimateSize: () => rowHeight,
    gap,
    overscan: 6,
    scrollMargin: margin,
  })

  useEffect(() => {
    const onScroll = () => (scrolledAt.current = Date.now())
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [scroller])

  useEffect(() => {
    if (followIndex < 0 || Date.now() - scrolledAt.current < 4000) return
    // Next frame: the list's offset (scrollMargin) is measured by then.
    const id = requestAnimationFrame(() => v.scrollToIndex(followIndex, { align: 'auto', behavior: 'smooth' }))
    return () => cancelAnimationFrame(id)
    // Only when the followed row changes, not on every list update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followIndex])

  return (
    <div ref={listRef} className="relative" style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((row) => (
        <div
          key={keyOf(items[row.index] as T, row.index)}
          className="absolute inset-x-0 top-0"
          style={{ height: rowHeight, transform: `translateY(${row.start - margin}px)` }}
        >
          {renderRow(items[row.index] as T, row.index)}
        </div>
      ))}
    </div>
  )
}
