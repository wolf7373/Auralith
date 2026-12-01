import { useSyncStore, type SyncStatus } from '../../stores/syncStore'

const LABEL: Partial<Record<SyncStatus, string>> = {
  synced: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline',
  error: 'Sync error',
}

const DOT: Partial<Record<SyncStatus, string>> = {
  synced: 'bg-[var(--color-primary)]',
  syncing: 'bg-[var(--text-secondary)] animate-pulse',
  offline: 'bg-[var(--text-muted)]',
  error: 'bg-[var(--error)]',
}

/** Sync status (SPEC G: "Synced" / "Syncing" / "Offline"); hidden when sync is not on for this device. */
export function SyncStatusPill() {
  const status = useSyncStore((s) => s.status)
  const error = useSyncStore((s) => s.error)
  const label = LABEL[status]
  if (!label) return null
  return (
    <span
      data-testid="sync-status"
      role="status"
      title={error ?? undefined}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
    >
      <span className={`w-2 h-2 rounded-full ${DOT[status]}`} />
      {label}
    </span>
  )
}
