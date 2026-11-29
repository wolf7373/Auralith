import { create } from 'zustand'

/**
 * disabled = no Supabase config in this build; off = this device has not turned sync on;
 * offline / syncing / synced / error = sync is on (shown as the status pill).
 */
export type SyncStatus = 'disabled' | 'off' | 'offline' | 'syncing' | 'synced' | 'error'

interface SyncState {
  status: SyncStatus
  pairingCode: string | null
  codeExpiresAt: number | null
  lastSyncedAt: number | null
  error: string | null
  deviceCount: number | null // devices in this device's group, null = unknown
  setStatus: (status: SyncStatus, error?: string | null) => void
  setPairingCode: (code: string | null, expiresAt?: number | null) => void
  setLastSyncedAt: (timestamp: number | null) => void
  setDeviceCount: (count: number | null) => void
}

export const useSyncStore = create<SyncState>((set) => ({
  status: 'off',
  pairingCode: null,
  codeExpiresAt: null,
  lastSyncedAt: null,
  error: null,
  deviceCount: null,
  setStatus: (status, error = null) => set({ status, error }),
  setPairingCode: (pairingCode, codeExpiresAt = null) => set({ pairingCode, codeExpiresAt }),
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
  setDeviceCount: (deviceCount) => set({ deviceCount }),
}))
