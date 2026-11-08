import type { SearchResponse, SearchResult, SearchMode } from './types'
import { getSearchInstances } from './instances'
import { queryPipedWithNextPage, queryPipedNextPage } from './pipedProvider'
import { queryInvidiousInstance } from './invidiousProvider'
import { queryYouTubeDataApi } from './youtubeApiProvider'
import { filterAndDedupeResults, type RawTrackCandidate } from './filter'
import { parseLinkUrl, fetchPlaylistTracks, fetchSpotifyTrackMeta } from './linkParser'
import { fetchSpotifyCollection } from './spotifyParser'
import { fetchVideoDetails } from './videoDetails'
import { normalizeQuery, rerankByRelevance } from './fuzzy'
import { fetchSearchSuggestions } from './suggestionsService'
import { isOnline } from '../network/onlineStatus'

const searchCache = new Map<string, SearchResponse>()
export const clearSearchCache = (): void => searchCache.clear()

async function searchDirect(
  query: string,
  mode: SearchMode = 'songs',
  timeoutMs = 4000
): Promise<SearchResponse> {
  const instances = getSearchInstances()
  const failedProviders: string[] = []
  const instanceErrors: Array<{ url: string; status?: number; message: string }> = []

  const promises = instances.map(async (inst) => {
    try {
      let candidates: RawTrackCandidate[]
      let nextpage: string | undefined
      if (inst.type === 'piped') {
        const res = await queryPipedWithNextPage(inst.url, query, timeoutMs, mode)
        candidates = res.candidates
        nextpage = res.nextpage
      } else {
        candidates = await queryInvidiousInstance(inst.url, query, timeoutMs, mode)
      }
      const filtered = filterAndDedupeResults(candidates, mode)
      if (filtered.length > 0) {
        return {
          results: filtered,
          provider: `${inst.type} (${inst.url})`,
          nextpage,
          instanceUrl: inst.url,
        }
      }
      throw new Error(`Empty from ${inst.url}`)
    } catch (err) {
      failedProviders.push(inst.url)
      const message = err instanceof Error ? err.message : String(err)
      const statusMatch = message.match(/HTTP\s+(\d+)/)
      const status = statusMatch?.[1] ? parseInt(statusMatch[1], 10) : message.includes('Timeout') || message.includes('abort') ? 504 : 503
      instanceErrors.push({ url: inst.url, status, message })
      throw err
    }
  })

  try {
    const winner = await Promise.any(promises)
    console.info(`[Search] Provider won race: ${winner.provider}`)
    return {
      results: rerankByRelevance(winner.results, query, mode),
      provider: winner.provider,
      failedProviders,
      nextPageToken: winner.nextpage,
      providerInstanceUrl: winner.instanceUrl,
    }
  } catch {
    console.warn('[Search] All public instances failed, checking YouTube Data API v3 fallback...')
    try {
      const apiResults = filterAndDedupeResults(await queryYouTubeDataApi(query, timeoutMs), mode)
      if (apiResults.length > 0) {
        return { results: rerankByRelevance(apiResults, query, mode), provider: 'YouTube Data API v3', failedProviders }
      }
    } catch {
      // Fallback API failure ignored
    }
    const has429 = instanceErrors.some((e) => e.status === 429)
    const lastErr = instanceErrors.find((e) => e.status === 429) || instanceErrors[0]
    return {
      results: [],
      provider: 'none',
      failedProviders,
      errorType: 'provider_error',
      lastStatusCode: has429 ? 429 : lastErr?.status || 503,
      lastErrorMessage: lastErr?.message || 'All search instances failed',
    }
  }
}

export async function loadMoreSearchResults(
  query: string,
  nextPageToken: string,
  instanceUrl?: string,
  mode: SearchMode = 'songs'
): Promise<{ results: SearchResult[]; nextPageToken?: string }> {
  if (!nextPageToken) return { results: [] }
  const url =
    instanceUrl ||
    getSearchInstances().find((i) => i.type === 'piped')?.url ||
    'https://pipedapi.ducks.party'
  try {
    const res = await queryPipedNextPage(url, nextPageToken, query, 5000, mode)
    const filtered = filterAndDedupeResults(res.candidates, mode)
    return {
      results: rerankByRelevance(filtered, query, mode),
      nextPageToken: res.nextpage,
    }
  } catch (err) {
    console.warn('[Search] loadMoreSearchResults failed:', err)
    return { results: [] }
  }
}

export async function executeSearch(
  rawQuery: string,
  mode: SearchMode = 'songs'
): Promise<SearchResponse> {
  if (!isOnline()) {
    throw new Error('Offline: internet chahiye')
  }

  const trimmed = rawQuery.trim()
  if (!trimmed) return { results: [], provider: 'none', failedProviders: [] }

  const parsed = parseLinkUrl(trimmed)
  if (parsed.type === 'rejected') throw new Error(parsed.message || 'Link not supported')
  if (parsed.type === 'error') throw new Error(parsed.message || 'Invalid link or search query')
  if (parsed.type === 'video' && parsed.videoId) {
    const details = await fetchVideoDetails(parsed.videoId)
    const single: SearchResult = {
      id: `yt-${parsed.videoId}`,
      title: details?.title || 'YouTube video',
      artist: details?.author || 'YouTube video',
      duration: details?.duration && details.duration > 0 ? details.duration : 0,
      sourceType: 'youtube',
      youtubeVideoId: parsed.videoId,
      thumbnailUrl: `https://i.ytimg.com/vi/${parsed.videoId}/mqdefault.jpg`,
      createdAt: Date.now(),
    }
    return { results: [single], provider: 'direct-video-link', failedProviders: [] }
  }
  if (parsed.type === 'playlist' && parsed.playlistId) {
    return { results: await fetchPlaylistTracks(parsed.playlistId), provider: 'playlist-resolver', failedProviders: [] }
  }
  if (parsed.type === 'spotify_track' && parsed.query) {
    const meta = await fetchSpotifyTrackMeta(parsed.query)
    return executeSearch(meta?.title || trimmed, mode)
  }
  if (parsed.type === 'spotify_collection' && parsed.spotifyCollectionId && parsed.spotifyCollectionType) {
    const collection = await fetchSpotifyCollection(parsed.spotifyCollectionId, parsed.spotifyCollectionType)
    return {
      results: [],
      provider: `spotify-${collection.type}`,
      failedProviders: [],
      spotifyCollection: collection,
    }
  }

  const normalized = normalizeQuery(trimmed)
  const cacheKey = `${mode}:${normalized}`
  if (searchCache.has(cacheKey)) return { ...searchCache.get(cacheKey)!, fromCache: true }

  let response = await searchDirect(normalized, mode)

  // Typo-tolerant retry chain if < 3 results
  if (response.results.length < 3) {
    try {
      const suggestions = await fetchSearchSuggestions(normalized)
      if (suggestions[0] && normalizeQuery(suggestions[0]) !== normalized) {
        const sRes = await searchDirect(suggestions[0], mode)
        if (sRes.results.length >= 3) response = { ...sRes, correctedQuery: suggestions[0] }
      }
    } catch {
      // Suggestion retry failed, proceed to next fallback
    }

    if (response.results.length < 3) {
      try {
        const songRes = await searchDirect(`${normalized} song`, mode)
        if (songRes.results.length > response.results.length) {
          response = { ...songRes, correctedQuery: `${trimmed} (song)` }
        }
      } catch {
        // Appended song retry failed
      }
    }
  }

  if (response.results.length === 0 && !response.errorType) {
    response.errorType = 'not_found'
  }

  searchCache.set(cacheKey, response)
  return response
}
