export type OnlineListener = (online: boolean) => void

let isNetworkOnline =
  typeof window !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
    ? navigator.onLine
    : true
const listeners = new Set<OnlineListener>()

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    isNetworkOnline = true
    listeners.forEach((fn) => fn(true))
  })

  window.addEventListener('offline', () => {
    isNetworkOnline = false
    listeners.forEach((fn) => fn(false))
  })
}

export function isOnline(): boolean {
  if (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.onLine === 'boolean'
  ) {
    return navigator.onLine
  }
  return isNetworkOnline
}

export function subscribeOnlineStatus(listener: OnlineListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

