import { useState, useEffect } from 'react'
import { isOnline, subscribeOnlineStatus } from '../../services/network/onlineStatus'
import { AlertCircle } from '../ui/Icons'

export function OfflineBanner() {
  const [online, setOnline] = useState<boolean>(isOnline)

  useEffect(() => {
    return subscribeOnlineStatus((status) => {
      setOnline(status)
    })
  }, [])

  if (online) return null

  return (
    <div
      role="status"
      aria-live="assertive"
      data-testid="offline-banner"
      className="w-full bg-[var(--warning)]/12 backdrop-blur-xl border-b border-[var(--warning)]/30 text-[var(--warning)] px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2 select-none z-50 transition-all duration-200"
    >
      <AlertCircle className="w-3.5 h-3.5 text-[var(--warning)] flex-shrink-0" />
      <span>Offline: only your saved files can play</span>
    </div>
  )
}

