import type { ProviderInstance } from './types'
import { DEFAULT_SEARCH_INSTANCES } from './instances'

export interface InstanceHealthRecord {
  url: string
  type: 'piped' | 'invidious'
  status: 'healthy' | 'tripped'
  consecutiveFailures: number
  lastFailureTime: number | null
  lastSuccessTime: number | null
  latencies: number[]
  avgLatency: number
}

const FAILURE_THRESHOLD = 2
const COOLDOWN_MS = 10 * 60 * 1000 // 10 minutes circuit breaker cooldown
const MAX_ROLLING_LATENCIES = 10
const STORAGE_KEY = 'again-gain-search-instance-health'

const healthMap: Map<string, InstanceHealthRecord> = new Map()
let isInitialized = false

function createDefaultRecord(url: string, type?: 'piped' | 'invidious'): InstanceHealthRecord {
  return {
    url,
    type: type || (url.includes('piped') ? 'piped' : 'invidious'),
    status: 'healthy',
    consecutiveFailures: 0,
    lastFailureTime: null,
    lastSuccessTime: null,
    latencies: [],
    avgLatency: 0,
  }
}

function initHealthMap(): void {
  if (isInitialized) return
  isInitialized = true
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, InstanceHealthRecord>
        Object.entries(parsed).forEach(([url, rec]) => {
          healthMap.set(url, { ...rec, latencies: Array.isArray(rec.latencies) ? rec.latencies : [] })
        })
      }
    } catch { /* ignore */ }
  }
  DEFAULT_SEARCH_INSTANCES.forEach((inst) => {
    if (!healthMap.has(inst.url)) healthMap.set(inst.url, createDefaultRecord(inst.url, inst.type))
  })
}

function persistHealthMap(): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const obj: Record<string, InstanceHealthRecord> = {}
    healthMap.forEach((rec, url) => { obj[url] = rec })
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(obj))
  } catch { /* ignore */ }
}

export function recordInstanceSuccess(url: string, latencyMs: number): void {
  initHealthMap()
  const rec = healthMap.get(url) || createDefaultRecord(url)
  const latencies = [...rec.latencies, latencyMs].slice(-MAX_ROLLING_LATENCIES)
  const avgLatency = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)

  healthMap.set(url, {
    ...rec,
    status: 'healthy',
    consecutiveFailures: 0,
    lastSuccessTime: Date.now(),
    latencies,
    avgLatency,
  })
  persistHealthMap()
}

export function recordInstanceFailure(url: string): void {
  initHealthMap()
  const rec = healthMap.get(url) || createDefaultRecord(url)
  const failures = rec.consecutiveFailures + 1
  healthMap.set(url, {
    ...rec,
    consecutiveFailures: failures,
    status: failures >= FAILURE_THRESHOLD ? 'tripped' : rec.status,
    lastFailureTime: Date.now(),
  })
  persistHealthMap()
}

export function getEligibleInstances(
  allInstances: ProviderInstance[] = DEFAULT_SEARCH_INSTANCES
): ProviderInstance[] {
  initHealthMap()
  const now = Date.now()
  const healthy: ProviderInstance[] = []
  const cooldownExpired: ProviderInstance[] = []

  allInstances.forEach((inst) => {
    const rec = healthMap.get(inst.url)
    if (!rec || rec.status === 'healthy' || rec.consecutiveFailures < FAILURE_THRESHOLD) {
      healthy.push(inst)
    } else if (rec.lastFailureTime && now - rec.lastFailureTime >= COOLDOWN_MS) {
      cooldownExpired.push(inst)
    }
  })

  healthy.sort((a, b) => {
    const aLat = healthMap.get(a.url)?.avgLatency || 9999
    const bLat = healthMap.get(b.url)?.avgLatency || 9999
    return aLat - bLat
  })

  const probe = cooldownExpired.length > 0 ? [cooldownExpired[0]!] : []
  const candidates = [...healthy, ...probe]
  return candidates.length === 0 ? [...allInstances] : candidates
}

export function getInstanceHealthSnapshot(): InstanceHealthRecord[] {
  initHealthMap()
  return Array.from(healthMap.values())
}

export function resetInstanceHealth(): void {
  healthMap.clear()
  isInitialized = false
  if (typeof window !== 'undefined' && window.localStorage) {
    try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
  }
}
