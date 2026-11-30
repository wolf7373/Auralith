import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DropdownMenu, type DropdownItem } from './DropdownMenu'

export type { DropdownItem } from './DropdownMenu'

export interface DropdownProps {
  items: DropdownItem[]
  children: ReactNode
}

const GAP = 4
const MARGIN = 8

/**
 * Click-to-open menu. The list renders in a portal: inside the nearest dialog (e.g. the Now Playing drawer, so the
 * drawer's focus trap and outside-tap close don't fight it) or in <body>. Opens below the trigger, flips above
 * or right-aligns when there is no room. Outside tap, Escape, scroll and resize close it.
 */
export function Dropdown({ items, children }: DropdownProps) {
  const [container, setContainer] = useState<Element | null>(null)
  const [focusFirst, setFocusFirst] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const placedAt = useRef<{ top: number; left: number } | null>(null)
  const menuId = useId()
  const open = container !== null

  const close = useCallback((refocus: boolean) => {
    setContainer(null)
    if (refocus) triggerRef.current?.querySelector<HTMLElement>('button, [tabindex]')?.focus()
  }, [])

  const toggle = (e: MouseEvent) => {
    if (open) return close(false)
    const trigger = triggerRef.current
    if (!trigger) return
    setFocusFirst(e.detail === 0) // keyboard "click" (Enter/Space): move focus into the menu
    setContainer(trigger.closest('[role="dialog"]') ?? document.body)
  }

  // Place the menu. It first renders hidden at top/left 0, so its rect also gives the containing block's origin
  // (non-zero inside a transformed drawer).
  useLayoutEffect(() => {
    const trigger = triggerRef.current
    const menu = menuRef.current
    if (!open || !trigger || !menu) return
    const t = trigger.getBoundingClientRect()
    const m = menu.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    let left = t.left
    if (left + m.width > vw - MARGIN) left = Math.max(MARGIN, t.right - m.width)
    let top = t.bottom + GAP
    if (top + m.height > vh - MARGIN && t.top - GAP - m.height >= MARGIN) top = t.top - GAP - m.height
    menu.style.top = `${top - m.top}px`
    menu.style.left = `${left - m.left}px`
    menu.style.visibility = 'visible'
    placedAt.current = { top: t.top, left: t.left }
    if (focusFirst) menu.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [open, focusFirst])

  // Menu state on the trigger button itself (the wrapper div is only a click catcher).
  useEffect(() => {
    const button = triggerRef.current?.querySelector('button')
    if (!button) return
    button.setAttribute('aria-haspopup', 'menu')
    button.setAttribute('aria-expanded', String(open))
    if (open) button.setAttribute('aria-controls', menuId)
    else button.removeAttribute('aria-controls')
  }, [open, menuId])

  useEffect(() => {
    if (!open) return
    const inside = (target: EventTarget | null) =>
      target instanceof Node && (triggerRef.current?.contains(target) || menuRef.current?.contains(target))
    const onPointerDown = (e: PointerEvent) => {
      if (!inside(e.target)) close(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close(true)
      }
    }
    // Close only when a scroll moved the trigger. Scrolls elsewhere (lyrics, queue, the menu itself) and the
    // synthetic per-frame "scroll" from useFollowAnchorAnimations leave it in place.
    const onScroll = () => {
      const t = triggerRef.current?.getBoundingClientRect()
      const at = placedAt.current
      if (t && at && Math.abs(t.top - at.top) + Math.abs(t.left - at.left) > 2) close(false)
    }
    const onResize = () => close(false)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open, close])

  return (
    <>
      <div ref={triggerRef} className="inline-flex" onClick={toggle}>
        {children}
      </div>
      {container &&
        createPortal(
          <DropdownMenu id={menuId} items={items} menuRef={menuRef} onPick={() => close(false)} onTabOut={() => close(false)} />,
          container,
        )}
    </>
  )
}
