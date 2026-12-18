import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DropdownMenu, type DropdownItem } from './DropdownMenu'
import { scrollClosesMenu } from './menuScroll'

export type { DropdownItem } from './DropdownMenu'

export interface DropdownProps {
  items: DropdownItem[]
  children: ReactNode
  /**
   * Selector of an element drawn above dialogs (the video over the Now Playing media card). Inside a dialog the
   * menu would sit under it, so the menu never opens over it and scrolls inside the room that is left.
   */
  avoid?: string
}

const GAP = 4
const MARGIN = 8

/**
 * Click-to-open menu. The list renders in a portal: inside the nearest dialog (e.g. the Now Playing drawer, so the
 * drawer's focus trap and outside-tap close don't fight it) or in <body>. Opens below the trigger, flips above
 * or right-aligns when there is no room, and scrolls when neither side fits. Outside tap, Escape, a scroll that
 * moves the trigger, and resize close it.
 */
export function Dropdown({ items, children, avoid }: DropdownProps) {
  const [container, setContainer] = useState<Element | null>(null)
  const [focusFirst, setFocusFirst] = useState(false)
  const refocusOnPickRef = useRef(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const open = container !== null

  const close = useCallback((refocus: boolean) => {
    setContainer(null)
    if (!refocus) return
    // The button, not a wrapper div that a press animation made focusable.
    const t = triggerRef.current
    ;(t?.querySelector<HTMLElement>('button') ?? t?.querySelector<HTMLElement>('[tabindex]'))?.focus()
  }, [])

  const toggle = (e: MouseEvent) => {
    if (open) return close(false)
    const trigger = triggerRef.current
    if (!trigger) return
    const btn = trigger.querySelector<HTMLElement>('button') ?? trigger.querySelector<HTMLElement>('[tabindex]')
    let focusVisible = false
    try {
      focusVisible = Boolean(btn?.matches(':focus-visible'))
    } catch {
      focusVisible = false
    }
    refocusOnPickRef.current = focusVisible
    setFocusFirst(e.detail === 0 || focusVisible)
    setContainer(trigger.closest('[role="dialog"]') ?? document.body)
  }

  // Place the menu. It first renders hidden at top/left 0, so its rect also gives the containing block's origin
  // (non-zero inside a transformed drawer).
  useLayoutEffect(() => {
    const trigger = triggerRef.current
    const menu = menuRef.current
    if (!container || !trigger || !menu) return
    const t = trigger.getBoundingClientRect()
    const m = menu.getBoundingClientRect()
    // Room: the viewport and, inside a dialog, the dialog's box too (it clips the menu).
    const box = container === document.body ? null : container.getBoundingClientRect()
    const minX = Math.max(0, box?.left ?? 0) + MARGIN
    const maxX = Math.min(window.innerWidth, box?.right ?? Infinity) - MARGIN
    let minY = Math.max(0, box?.top ?? 0) + MARGIN
    const maxY = Math.min(window.innerHeight, box?.bottom ?? Infinity) - MARGIN
    let left = t.left
    if (left + m.width > maxX) left = Math.max(minX, t.right - m.width)
    const a = box && avoid ? document.querySelector(avoid)?.getBoundingClientRect() : undefined
    if (a && a.height > 0 && a.bottom <= t.top && a.left < left + m.width && left < a.right) minY = Math.max(minY, a.bottom + GAP)
    const below = maxY - (t.bottom + GAP)
    const above = t.top - GAP - minY
    const up = m.height > below && above > below
    const room = Math.max(0, up ? above : below)
    if (m.height > room) menu.style.maxHeight = `${room}px`
    const top = up ? t.top - GAP - Math.min(m.height, room) : t.bottom + GAP
    menu.style.top = `${top - m.top}px`
    menu.style.left = `${left - m.left}px`
    menu.style.visibility = 'visible'
    if (focusFirst) menu.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [container, focusFirst, avoid])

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
    const onScroll = (e: Event) => {
      if (scrollClosesMenu(e, triggerRef.current)) close(false)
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
          <DropdownMenu id={menuId} items={items} menuRef={menuRef} onPick={() => close(refocusOnPickRef.current)} onTabOut={() => close(true)} />,
          container,
        )}
    </>
  )
}
