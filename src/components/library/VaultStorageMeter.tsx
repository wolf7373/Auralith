import { useState, useEffect } from 'react'
import { HardDrive, ShieldCheck } from '../ui'
import { getStorageUsage, getVaultTotalSize, requestPersistentStorage } from '../../services/vault/vaultDb'
import { formatBytes } from '../../utils/librarySummary'

interface VaultStorageMeterProps {
  refreshTrigger: number
}

export function VaultStorageMeter({ refreshTrigger }: VaultStorageMeterProps) {
  const [vaultBytes, setVaultBytes] = useState(0)
  const [usageInfo, setUsageInfo] = useState<{
    usage: number
    quota: number
    percent: number
    isPersisted: boolean
  }>({ usage: 0, quota: 1, percent: 0, isPersisted: false })

  useEffect(() => {
    let isMounted = true
    void Promise.all([getVaultTotalSize(), getStorageUsage()]).then(([vaultSize, info]) => {
      if (isMounted) {
        setVaultBytes(vaultSize)
        setUsageInfo(info)
      }
    })
    return () => {
      isMounted = false
    }
  }, [refreshTrigger])

  const handleRequestPersist = async () => {
    const granted = await requestPersistentStorage()
    if (granted) {
      setUsageInfo((prev) => ({ ...prev, isPersisted: true }))
    }
  }

  return (
    <div className="p-4 md:p-5 rounded-[26px] glass space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)] flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--text-primary)]">Storage on this device</span>
            <span className="block text-xs text-[var(--text-secondary)] tabular-nums truncate">Your files: {formatBytes(vaultBytes)}</span>
          </span>
        </div>
        {usageInfo.isPersisted ? (
          <span className="shrink-0 flex items-center gap-1 text-xs font-medium text-[var(--success)]">
            <ShieldCheck className="w-4 h-4" />
            Protected
          </span>
        ) : (
          <button
            type="button"
            onClick={handleRequestPersist}
            className="shrink-0 min-h-[40px] px-3.5 rounded-full glass text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer transition-colors"
            title="Ask the browser not to clear your saved music when the device is low on space"
          >
            Protect files
          </button>
        )}
      </div>
      <div
        className="w-full h-2 rounded-full bg-[var(--bg-glass-strong)] overflow-hidden"
        role="progressbar"
        aria-label="Storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(usageInfo.percent)}
      >
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,var(--aura-3),var(--aura-1))] shadow-[0_0_12px_var(--aura-1)] transition-all duration-300"
          style={{ width: `${Math.max(2, usageInfo.percent)}%` }}
        />
      </div>
      <p className="min-h-[16px] text-xs leading-4 text-[var(--text-muted)] tabular-nums">
        {Number.isFinite(usageInfo.usage) && usageInfo.usage > 0 ? `${formatBytes(usageInfo.usage)} used` : null}
      </p>
    </div>
  )
}
