import type { ProviderInstance } from './types'

/**
 * Public Piped and Invidious instances used in the provider fallback chain.
 * Managed with rolling health metrics and circuit breaking via instanceHealth.ts.
 */
export const DEFAULT_SEARCH_INSTANCES: ProviderInstance[] = [
  { url: 'https://pipedapi.ducks.party', type: 'piped' },
  { url: 'https://yt.chocolatemoo53.com', type: 'invidious' },
  // Added 2026-11-30 (BUG-034 follow-up): answered real searches when 12 of the older 14 did not.
  { url: 'https://api.piped.private.coffee', type: 'piped' },
  { url: 'https://invidious.materialio.us', type: 'invidious' },
  { url: 'https://invidious.projectsegfau.lt', type: 'invidious' },
  { url: 'https://inv.bp.projectsegfau.lt', type: 'invidious' },
  { url: 'https://yewtu.be', type: 'invidious' },
  { url: 'https://iv.ggtyler.dev', type: 'invidious' },
  { url: 'https://invidious.nerdvpn.de', type: 'invidious' },
  { url: 'https://inv.nadeko.net', type: 'invidious' },
  { url: 'https://invidious.tiekoetter.com', type: 'invidious' },
  { url: 'https://pipedapi.leptons.xyz', type: 'piped' },
  { url: 'https://pipedapi.r4fo.com', type: 'piped' },
  { url: 'https://pipedapi.kavin.rocks', type: 'piped' },
  { url: 'https://invidious.lunar.icu', type: 'invidious' },
  { url: 'https://piped-api.lunar.icu', type: 'piped' },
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
