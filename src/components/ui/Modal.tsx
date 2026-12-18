import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from './Icons'

export interface ModalProps {
  open: boolean
  title?: ReactNode
  onClose: () => void
  children: ReactNode
}

// Body scroll lock shared by open modals: the first one saves overflow, the last one to close restores it.
let scrollLocks = 0
let savedOverflow = ''

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Centered dialog in a portal. Closed = nothing rendered (content state resets on reopen).
 * Escape, the close button and a tap on the backdrop close it; Tab stays inside; focus returns to the opener.
 */
export function Modal({ open, ...rest }: ModalProps) {
  if (!open || typeof document === 'undefined') return null
  return <ModalPortal {...rest} />
}

function ModalPortal(props: Omit<ModalProps, 'open'>) {
  // An open drawer (vaul/Radix) makes the rest of the page inert and pulls focus back into itself,
  // so a modal opened while it is open lives inside it (same idea as Dropdown). Chosen once per opening.
  const [host] = useState(() => document.querySelector<HTMLElement>('[data-vaul-drawer][data-state="open"]') ?? document.body)
  return createPortal(<ModalPanel {...props} />, host)
}

function ModalPanel({ title, onClose, children }: Omit<ModalProps, 'open'>) {
  const panelRef = useRef<HTMLDivElement>(null)
  const pressStartedOnBackdrop = useRef(false)
  const titleId = useId()
  const closeRef = useRef(onClose)
  // Read on the first render, before an autoFocus field inside the dialog takes focus.
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const panel = panelRef.current
    // An autoFocus field inside keeps its focus; otherwise the dialog itself takes it.
    if (panel && !panel.contains(document.activeElement)) panel.focus()
    if (scrollLocks++ === 0) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (--scrollLocks === 0) document.body.style.overflow = savedOverflow
      if (opener?.isConnected) opener.focus()
    }
  }, [opener])

  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panelRef.current) return
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) {
      e.preventDefault()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault()
      last?.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first?.focus()
    }
  }

  return (
    <div
      data-testid="modal-backdrop"
      // Inside a drawer, a drag in the modal must not drag the drawer.
      data-vaul-no-drag=""
      className="fixed inset-0 z-[var(--z-modal,50)] flex items-center justify-center p-4 bg-black/50 auralith-fade-in"
      onPointerDown={(e) => {
        pressStartedOnBackdrop.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        // Only a press that starts and ends on the backdrop closes (not a text selection dragged out of the panel).
        if (e.target === e.currentTarget && pressStartedOnBackdrop.current) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onKeyDown={trapTab}
        className="relative w-full max-w-[520px] max-h-[85dvh] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 text-[var(--text-primary)] shadow-2xl outline-none auralith-pop-in"
      >
        <div className="flex items-start justify-between gap-4">
          {title ? (
            <h2 id={titleId} className="text-base font-semibold leading-6">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 w-8 h-8 flex-shrink-0 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-strong)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
