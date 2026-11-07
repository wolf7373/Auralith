import { useState, useEffect } from 'react'
import { AlertCircle, Check, Music } from './Icons'

export type ToastType = 'info' | 'success' | 'error' | 'warning'

export interface ToastItem {
  id: string
  content: string
  type: ToastType
}

type ToastListener = (toasts: ToastItem[]) => void

let activeToasts: ToastItem[] = []
const listeners = new Set<ToastListener>()

function notify() {
  const copy = [...activeToasts]
  listeners.forEach((fn) => fn(copy))
}

function removeToast(id: string) {
  activeToasts = activeToasts.filter((t) => t.id !== id)
  notify()
}

function showToast(content: string, type: ToastType = 'info') {
  const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  const item: ToastItem = { id, content, type }

  if (type === 'error') {
    // Up to 2 error toasts allowed
    const nonErrors = activeToasts.filter((t) => t.type !== 'error')
    const errors = activeToasts.filter((t) => t.type === 'error')
    activeToasts = [...nonErrors, ...errors.slice(-1), item]
  } else {
    // Single slot replacement: replaces any active non-error toast immediately
    const errors = activeToasts.filter((t) => t.type === 'error')
    activeToasts = [...errors, item]
  }

  notify()

  setTimeout(() => {
    removeToast(id)
  }, 1600)
}

export const toast = {
  info: (content: string) => showToast(content, 'info'),
  success: (content: string) => showToast(content, 'success'),
  error: (content: string) => showToast(content, 'error'),
  warning: (content: string) => showToast(content, 'warning'),
}

export const Toast = toast

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => {
    listeners.add(setToasts)
    setToasts([...activeToasts])
    return () => {
      listeners.delete(setToasts)
    }
  }, [])

  if (toasts.length === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[104px] md:bottom-[96px] left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none select-none max-w-[90vw]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-150 ease-out transform scale-100 opacity-100 animate-in fade-in zoom-in-95"
        >
          {t.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
          ) : t.type === 'success' ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          ) : (
            <Music className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
          )}
          <span className="truncate max-w-[320px]">{t.content}</span>
        </div>
      ))}
    </div>
  )
}
