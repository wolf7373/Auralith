export type ToastType = 'info' | 'success' | 'error' | 'warning'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastItem {
  id: string
  content: string
  type: ToastType
  action?: ToastAction
}

export type ToastListener = (toasts: ToastItem[]) => void

let activeToasts: ToastItem[] = []
const listeners = new Set<ToastListener>()

function notify() {
  const copy = [...activeToasts]
  listeners.forEach((fn) => fn(copy))
}

export function getActiveToasts(): ToastItem[] {
  return [...activeToasts]
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener)
  listener(getActiveToasts())
  return () => {
    listeners.delete(listener)
  }
}

export function removeToast(id: string): void {
  activeToasts = activeToasts.filter((t) => t.id !== id)
  notify()
}

export function showToast(content: string, type: ToastType = 'info', action?: ToastAction): void {
  const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  const item: ToastItem = { id, content, type, action }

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
  }, action ? 4000 : 1600)
}

export const toast = {
  info: (content: string, action?: ToastAction) => showToast(content, 'info', action),
  success: (content: string) => showToast(content, 'success'),
  error: (content: string) => showToast(content, 'error'),
  warning: (content: string) => showToast(content, 'warning'),
}

export const Toast = toast

