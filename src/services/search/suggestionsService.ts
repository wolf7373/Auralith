import { getSearchInstances } from './instances'
import { getEligibleInstances } from './instanceHealth'
import { raceInstancesInWaves } from './instanceWaves'
import { proxifyUrl } from './proxyUrl'

/**
 * Fetches search-as-you-type suggestions from active Piped/Invidious instances.
 * Returns at most maxResults (default 6) clean query strings. Health-sorted instances are asked in waves of 3
 * (see raceInstancesInWaves); suggestion endpoints do not count toward search health.
 */
export async function fetchSearchSuggestions(
  query: string,
  signal?: AbortSignal,
  maxResults = 6
): Promise<string[]> {
  const trimmed = query.trim()
  if (!trimmed || trimmed.length < 2) return []

  const instances = getEligibleInstances(getSearchInstances())
  const askInstance = async (inst: (typeof instances)[number], waveSignal: AbortSignal): Promise<string[]> => {
    const endpoint =
      inst.type === 'piped'
        ? `${inst.url.replace(/\/$/, '')}/suggestions?query=${encodeURIComponent(trimmed)}`
        : `${inst.url.replace(/\/$/, '')}/api/v1/search/suggestions?q=${encodeURIComponent(trimmed)}`

    const controller = new AbortController()
    const onParentAbort = () => controller.abort()
    waveSignal.addEventListener('abort', onParentAbort)
    const timer = setTimeout(() => controller.abort(), 2000)

    try {
      const res = await fetch(proxifyUrl(endpoint), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const data = (await res.json()) as
        | string[]
        | { suggestions?: string[] }
        | unknown

      let suggestions: string[] = []
      if (Array.isArray(data)) {
        suggestions = data.filter((s): s is string => typeof s === 'string')
      } else if (
        data &&
        typeof data === 'object' &&
        'suggestions' in data &&
        Array.isArray((data as { suggestions: unknown[] }).suggestions)
      ) {
        suggestions = (data as { suggestions: unknown[] }).suggestions.filter(
          (s): s is string => typeof s === 'string'
        )
      }

      if (suggestions.length > 0) return suggestions
      throw new Error('Empty suggestions')
    } finally {
      clearTimeout(timer)
      waveSignal.removeEventListener('abort', onParentAbort)
    }
  }

  try {
    const { value: winner } = await raceInstancesInWaves(instances, askInstance, { signal, recordHealth: false })
    return winner.slice(0, maxResults)
  } catch {
    return []
  }
}

