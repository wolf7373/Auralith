import { useState, useEffect, useLayoutEffect } from 'react'
import { AlertCircle, Check, Music } from './Icons'
import { subscribeToasts, removeToast, type ToastItem } from './toastService'

function measureBottomChromePx(): number {
  if (typeof document === 'undefined') return 0
  let total = 0
  const bar = document.querySelector<HTMLElement>('[data-bottom-player]')
  const nav = document.querySelector<HTMLElement>('nav[aria-label="Mobile Navigation"]')
  if (bar) total += bar.getBoundingClientRect().height
  if (nav) total += nav.getBoundingClientRect().height
  return Math.round(total)
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [bottomOffset, setBottomOffset] = useState(0)

  useEffect(() => {
    return subscribeToasts(setToasts)
  }, [])

  useLayoutEffect(() => {
    const update = () => setBottomOffset(measureBottomChromePx())
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    const bar = document.querySelector<HTMLElement>('[data-bottom-player]')
    const nav = document.querySelector<HTMLElement>('nav[aria-label="Mobile Navigation"]')
    if (bar) ro.observe(bar)
    if (nav) ro.observe(nav)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [toasts.length])

  if (toasts.length === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ bottom: `${bottomOffset + 12}px` }}
      className="fixed left-1/2 -translate-x-1/2 z-[var(--z-toast,60)] flex flex-col items-center gap-1.5 pointer-events-none select-none max-w-[90vw]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-150 ease-out transform scale-100 opacity-100 animate-in fade-in zoom-in-95"
        >
          {t.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
          ) : t.type === 'success' ? (
            <Check className="w-3.5 h-3.5 text-[var(--success)] flex-shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertCircle className="w-3.5 h-3.5 text-[var(--warning)] flex-shrink-0" />
          ) : (
            <Music className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
          )}
          <span className="truncate max-w-[320px]">{t.content}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onClick()
                removeToast(t.id)
              }}
              className="ml-1 px-2 py-0.5 rounded-full bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)] font-semibold hover:brightness-110 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-1)]"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
