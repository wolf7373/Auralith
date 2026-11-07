import { useState, useEffect } from 'react'
import { HardDrive, ShieldCheck, PressScale } from '../ui'
import {
  getStorageUsage,
  getVaultTotalSize,
  requestPersistentStorage,
} from '../../services/vault/vaultDb'

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB'
  const mb = bytes / (1024 * 1024)
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  return `${(mb / 1024).toFixed(2)} GB`
}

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
    <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold">
          <HardDrive className="w-4 h-4 text-[var(--color-primary)]" />
          <span>Device Vault Storage</span>
        </div>
        <div className="flex items-center gap-2">
          {usageInfo.isPersisted ? (
            <span className="flex items-center gap-1 text-[11px] text-[var(--success)] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Persisted</span>
            </span>
          ) : (
            <PressScale>
              <button
                type="button"
                onClick={handleRequestPersist}
                className="text-[11px] px-2 py-0.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                title="Prevent browser from evicting your saved music when low on disk space"
              >
                Persist storage
              </button>
            </PressScale>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <div className="w-full h-2 rounded-full bg-[var(--bg-base)] overflow-hidden border border-[var(--border-subtle)]">
          <div
            className="h-full bg-[var(--color-primary)] transition-all duration-300"
            style={{ width: `${Math.max(2, usageInfo.percent)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
          <span>Vault files: <strong>{formatBytes(vaultBytes)}</strong></span>
          <span>Used {formatBytes(usageInfo.usage)} of {formatBytes(usageInfo.quota)}</span>
        </div>
      </div>
    </div>
  )
}

