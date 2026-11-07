export interface VaultAudioItem {
  id: string
  name: string
  size: number
  mime: string
  duration: number
  title: string
  artist: string
  addedAt: number
  dedupeKey: string
  blob: Blob
  deletedAt?: number
}

export type VaultAudioMetadata = Omit<VaultAudioItem, 'blob'>

const DB_NAME = 'AgainGain_Vault'
const DB_VERSION = 1
const STORE_NAME = 'vault_audio'

// In-memory fallback for test environments without native IndexedDB
const memVault = new Map<string, VaultAudioItem>()

function getIDB(): IDBFactory | undefined {
  if (typeof window !== 'undefined' && window.indexedDB) {
    return window.indexedDB
  }
  return undefined
}

export function openVaultDb(): Promise<IDBDatabase> {
  const idb = getIDB()
  if (!idb) {
    return Promise.reject(new Error('IndexedDB not supported in this environment'))
  }

  return new Promise((resolve, reject) => {
    const req = idb.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('name', 'name', { unique: false })
        store.createIndex('addedAt', 'addedAt', { unique: false })
        store.createIndex('dedupeKey', 'dedupeKey', { unique: false })
      }
    }

    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB vault'))
  })
}

export async function saveVaultAudio(
  blob: Blob,
  meta: {
    name: string
    size: number
    mime?: string
    duration?: number
    title?: string
    artist?: string
    lastModified?: number
  }
): Promise<{ success: boolean; item?: VaultAudioItem; skipped?: boolean; error?: string }> {
  const dedupeKey = `${meta.name}_${meta.size}_${meta.lastModified || 0}`
  const existing = await findByDedupeKey(dedupeKey)
  if (existing) {
    return { success: false, skipped: true }
  }

  const id = `vault_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const item: VaultAudioItem = {
    id,
    name: meta.name,
    size: meta.size,
    mime: meta.mime || blob.type || 'audio/mpeg',
    duration: meta.duration || 0,
    title: meta.title || meta.name,
    artist: meta.artist || 'Local Audio',
    addedAt: Date.now(),
    dedupeKey,
    blob,
  }

  const idb = getIDB()
  if (!idb) {
    memVault.set(id, item)
    return { success: true, item }
  }

  try {
    const db = await openVaultDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const putReq = store.put(item)

      putReq.onsuccess = () => resolve({ success: true, item })
      putReq.onerror = () => {
        const err = putReq.error
        if (err && (err.name === 'QuotaExceededError' || err.name === 'QuotaExceeded')) {
          reject(new Error('Storage quota exceeded. Free up space on your device.'))
        } else {
          reject(err || new Error('Failed to save audio file'))
        }
      }
      tx.onerror = () => {
        const err = tx.error
        if (err && (err.name === 'QuotaExceededError' || err.name === 'QuotaExceeded')) {
          reject(new Error('Storage quota exceeded. Free up space on your device.'))
        } else {
          reject(err || new Error('Transaction failed'))
        }
      }
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: msg }
  }
}

export async function findByDedupeKey(dedupeKey: string): Promise<VaultAudioItem | null> {
  const idb = getIDB()
  if (!idb) {
    for (const item of memVault.values()) {
      if (item.dedupeKey === dedupeKey && !item.deletedAt) return item
    }
    return null
  }

  try {
    const db = await openVaultDb()
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const idx = store.index('dedupeKey')
      const req = idx.get(dedupeKey)
      req.onsuccess = () => {
        const res = req.result as VaultAudioItem | undefined
        resolve(res && !res.deletedAt ? res : null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

export async function getVaultAudio(id: string): Promise<VaultAudioItem | null> {
  const cleanId = id.replace(/^local:/, '')
  const idb = getIDB()
  if (!idb) {
    const item = memVault.get(cleanId)
    return item && !item.deletedAt ? item : null
  }

  try {
    const db = await openVaultDb()
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(cleanId)
      req.onsuccess = () => {
        const res = req.result as VaultAudioItem | undefined
        resolve(res && !res.deletedAt ? res : null)
      }
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

export async function deleteVaultAudio(id: string): Promise<void> {
  const cleanId = id.replace(/^local:/, '')
  const idb = getIDB()
  if (!idb) {
    memVault.delete(cleanId)
    return
  }

  const db = await openVaultDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req = store.delete(cleanId)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error || new Error('Failed to delete file from vault'))
  })
}

export async function listVaultMetadata(): Promise<VaultAudioMetadata[]> {
  const idb = getIDB()
  if (!idb) {
    return Array.from(memVault.values())
      .filter((i) => !i.deletedAt)
      .map((item) => ({
        id: item.id,
        name: item.name,
        size: item.size,
        mime: item.mime,
        duration: item.duration,
        title: item.title,
        artist: item.artist,
        addedAt: item.addedAt,
        dedupeKey: item.dedupeKey,
        deletedAt: item.deletedAt,
      }))
  }

  try {
    const db = await openVaultDb()
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()
      req.onsuccess = () => {
        const items = (req.result || []) as VaultAudioItem[]
        const metaList: VaultAudioMetadata[] = items
          .filter((i) => !i.deletedAt)
          .map((item) => ({
            id: item.id,
            name: item.name,
            size: item.size,
            mime: item.mime,
            duration: item.duration,
            title: item.title,
            artist: item.artist,
            addedAt: item.addedAt,
            dedupeKey: item.dedupeKey,
            deletedAt: item.deletedAt,
          }))
        resolve(metaList)
      }
      req.onerror = () => resolve([])
    })
  } catch {
    return []
  }
}

export async function getVaultTotalSize(): Promise<number> {
  const metaList = await listVaultMetadata()
  return metaList.reduce((acc, item) => acc + (item.size || 0), 0)
}

export async function getStorageUsage(): Promise<{
  usage: number
  quota: number
  percent: number
  isPersisted: boolean
}> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate()
      const usage = estimate.usage || 0
      const quota = estimate.quota || 1
      const percent = Math.min(100, Math.round((usage / quota) * 100))
      let isPersisted = false
      if (navigator.storage.persisted) {
        isPersisted = await navigator.storage.persisted()
      }
      return { usage, quota, percent, isPersisted }
    } catch {
      // Fallback
    }
  }
  const vaultSize = await getVaultTotalSize()
  return { usage: vaultSize, quota: 1024 * 1024 * 1024 * 5, percent: 1, isPersisted: false }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist()
    } catch {
      return false
    }
  }
  return false
}

export function clearMemVaultForTests(): void {
  memVault.clear()
}
