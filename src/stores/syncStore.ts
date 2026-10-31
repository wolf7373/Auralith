import { create } from 'zustand'

export type SyncStatus = 'offline' | 'connecting' | 'synced' | 'error'

interface SyncState {
  status: SyncStatus
  deviceId: string | null
  pairingCode: string | null
  lastSyncedAt: number | null
  setStatus: (status: SyncStatus) => void
  setDeviceId: (id: string | null) => void
  setPairingCode: (code: string | null) => void
  setLastSyncedAt: (timestamp: number | null) => void
}

export const useSyncStore = create<SyncState>((set) => ({
  status: 'offline',
  deviceId: null,
  pairingCode: null,
  lastSyncedAt: null,
  setStatus: (status) => set({ status }),
  setDeviceId: (deviceId) => set({ deviceId }),
  setPairingCode: (pairingCode) => set({ pairingCode }),
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
}))

