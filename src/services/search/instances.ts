import type { ProviderInstance } from './types'

/**
 * Public Piped and Invidious instances used in the provider fallback chain.
 * Ordered by observed latency and CORS reliability.
 */
export const DEFAULT_SEARCH_INSTANCES: ProviderInstance[] = [
  { url: 'https://pipedapi.ducks.party', type: 'piped' },
  { url: 'https://yt.chocolatemoo53.com', type: 'invidious' },
  { url: 'https://invidious.nerdvpn.de', type: 'invidious' },
  { url: 'https://inv.nadeko.net', type: 'invidious' },
  { url: 'https://pipedapi.leptons.xyz', type: 'piped' },
  { url: 'https://invidious.tiekoetter.com', type: 'invidious' },
  { url: 'https://pipedapi.r4fo.com', type: 'piped' },
  { url: 'https://pipedapi.kavin.rocks', type: 'piped' },
]

let activeInstances: ProviderInstance[] = [...DEFAULT_SEARCH_INSTANCES]

export function getSearchInstances(): ProviderInstance[] {
  return [...activeInstances]
}

export function setSearchInstances(instances: ProviderInstance[]): void {
  activeInstances = [...instances]
}

export function resetSearchInstances(): void {
  activeInstances = [...DEFAULT_SEARCH_INSTANCES]
}

