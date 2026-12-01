import type { KeyboardEvent, ReactNode, Ref } from 'react'

export type DropdownItem =
  | { key: string; label: ReactNode; icon?: ReactNode; onClick?: () => void; disabled?: boolean; type?: undefined }
  | { type: 'divider'; key?: string }
  | { type: 'group'; key: string; label: ReactNode; children: DropdownItem[] }

interface DropdownMenuProps {
  id: string
  items: DropdownItem[]
  menuRef: Ref<HTMLDivElement>
  /** Called before an item's own onClick: closes the menu and gives focus back to the trigger first, so a modal
   *  the item opens returns focus there when it closes. */
  onPick: () => void
  /** Tab: close and give focus back to the trigger (the focused item is about to unmount). */
  onTabOut: () => void
}

const ITEM_SELECTOR = '[role="menuitem"]:not(:disabled)'

function moveFocus(menu: HTMLElement, key: string) {
  const items = Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
  if (items.length === 0) return
  const last = items.length - 1
  const at = items.indexOf(document.activeElement as HTMLElement)
  let next: number
  if (key === 'Home') next = 0
  else if (key === 'End') next = last
  else if (at < 0) next = key === 'ArrowDown' ? 0 : last
  else next = key === 'ArrowDown' ? (at === last ? 0 : at + 1) : at === 0 ? last : at - 1
  items[next]?.focus()
}

/** The popup list. Placed by Dropdown (fixed position, hidden until measured). */
export function DropdownMenu({ id, items, menuRef, onPick, onTabOut }: DropdownMenuProps) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault()
      moveFocus(e.currentTarget, e.key)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      onTabOut()
    }
  }

  const renderItems = (list: DropdownItem[]): ReactNode =>
    list.map((item, i) => {
      if (item.type === 'divider') {
        return <div key={item.key ?? `divider-${i}`} role="separator" className="my-1 h-px bg-[var(--border-subtle)]" />
      }
      if (item.type === 'group') {
        return (
          <div key={item.key} role="group" aria-labelledby={`${id}-${item.key}`}>
            <div id={`${id}-${item.key}`} className="px-3 pt-2 pb-1">
              {item.label}
            </div>
            {renderItems(item.children)}
          </div>
        )
      }
      return (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          disabled={item.disabled}
          onClick={() => {
            onPick()
            item.onClick?.()
          }}
          className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)] focus-visible:bg-[var(--bg-glass-strong)] outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors"
        >
          {item.icon && <span className="flex-shrink-0 flex items-center">{item.icon}</span>}
          <span className="flex-1 min-w-0">{item.label}</span>
        </button>
      )
    })

  return (
    <div
      ref={menuRef}
      id={id}
      role="menu"
      data-vaul-no-drag=""
      onKeyDown={onKeyDown}
      // Clicks inside the portal bubble through the React tree; keep them from reaching row/card handlers.
      onClick={(e) => e.stopPropagation()}
      style={{ top: 0, left: 0, visibility: 'hidden' }}
      className="fixed z-[var(--z-popover,50)] min-w-[168px] max-w-[min(320px,calc(100vw-16px))] max-h-[70dvh] overflow-y-auto p-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl auralith-fade-in"
    >
      {renderItems(items)}
    </div>
  )
}
