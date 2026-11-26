import type { SearchResponse, SearchResult, SearchMode } from './types'
import { getSearchInstances } from './instances'
import type { ProviderInstance } from './types'
import { getEligibleInstances } from './instanceHealth'
import { raceInstancesInWaves } from './instanceWaves'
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

/** Same query (mode + normalized text) within 5 minutes: answered from memory, 0 proxy calls. */
export const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000
const searchCache = new Map<string, { at: number; response: SearchResponse }>()
export const clearSearchCache = (): void => searchCache.clear()

interface InstanceHit {
  results: SearchResult[]
  provider: string
  providerType: 'piped' | 'invidious'
  nextpage?: string
  nextPageNumber?: number
  instanceUrl: string
}

async function searchDirect(
  query: string,
  mode: SearchMode = 'songs',
  timeoutMs = 4000
): Promise<SearchResponse> {
  // Health-sorted (fastest healthy first, tripped ones skipped); asked in staggered waves, not all at once.
  const instances = getEligibleInstances(getSearchInstances())
  const failedProviders: string[] = []
  const instanceErrors: Array<{ url: string; status?: number; message: string }> = []

  const recordError = (url: string, err: unknown) => {
    failedProviders.push(url)
    const message = err instanceof Error ? err.message : String(err)
    const statusMatch = message.match(/HTTP\s+(\d+)/)
    const status = statusMatch?.[1] ? parseInt(statusMatch[1], 10) : message.includes('Timeout') || message.includes('abort') ? 504 : 503
    instanceErrors.push({ url, status, message })
  }

  const askInstanceOnce = async (inst: ProviderInstance, signal: AbortSignal): Promise<InstanceHit> => {
    let candidates: RawTrackCandidate[]
    let nextpage: string | undefined
    if (inst.type === 'piped') {
      const res = await queryPipedWithNextPage(inst.url, query, timeoutMs, mode, signal)
      candidates = res.candidates
      nextpage = res.nextpage
    } else {
      candidates = await queryInvidiousInstance(inst.url, query, timeoutMs, mode, 1, signal)
    }
    const filtered = filterAndDedupeResults(candidates, mode)
    if (filtered.length === 0) throw new Error(`Empty from ${inst.url}`)
    return {
      results: filtered,
      provider: `${inst.type} (${inst.url})`,
      providerType: inst.type as 'piped' | 'invidious',
      nextpage,
      nextPageNumber: inst.type === 'invidious' ? 2 : undefined,
      instanceUrl: inst.url,
    }
  }

  const askInstance = (inst: ProviderInstance, signal: AbortSignal): Promise<InstanceHit> =>
    askInstanceOnce(inst, signal).catch((err: unknown) => {
      if (!signal.aborted) recordError(inst.url, err) // a request we cancelled (another instance won) is no failure
      throw err
    })

  try {
    const { value: winner } = await raceInstancesInWaves(instances, askInstance)
    console.info(`[Search] Provider won race: ${winner.provider}`)
    const hasMore = (winner.providerType === 'piped' ? Boolean(winner.nextpage) : true) && winner.results.length >= 10
    return {
      results: rerankByRelevance(winner.results, query, mode),
      provider: winner.provider,
      providerType: winner.providerType,
      failedProviders,
      nextPageToken: winner.nextpage,
      nextPageNumber: winner.nextPageNumber,
      providerInstanceUrl: winner.instanceUrl,
      hasMore,
    }
  } catch {
    console.warn('[Search] All public instances failed, checking YouTube Data API v3 fallback...')
    try {
      const apiRes = await queryYouTubeDataApi(query, timeoutMs)
      const apiResults = filterAndDedupeResults(apiRes.candidates, mode)
      if (apiResults.length > 0) {
        return {
          results: rerankByRelevance(apiResults, query, mode),
          provider: 'YouTube Data API v3',
          providerType: 'youtube_api',
          failedProviders,
          nextPageToken: apiRes.nextPageToken,
          hasMore: Boolean(apiRes.nextPageToken),
        }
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

export interface LoadMoreParams {
  query: string
  existingResults: SearchResult[]
  nextPageToken?: string
  nextPageNumber?: number
  providerType?: 'piped' | 'invidious' | 'youtube_api'
  providerInstanceUrl?: string
  mode?: SearchMode
}

export interface LoadMoreResult {
  newResults: SearchResult[]
  totalResults: SearchResult[]
  nextPageToken?: string
  nextPageNumber?: number
  hasMore: boolean
  message?: string
}

export async function loadMoreSearchResults(
  params: LoadMoreParams
): Promise<LoadMoreResult> {
  const {
    query,
    existingResults,
    nextPageToken,
    nextPageNumber,
    providerType = 'piped',
    providerInstanceUrl,
    mode = 'songs',
  } = params

  if (existingResults.length >= 100) {
    return {
      newResults: [],
      totalResults: existingResults,
      hasMore: false,
      message: 'Reached maximum results limit (100 tracks)',
    }
  }

  const existingIds = new Set(existingResults.map((r) => r.youtubeVideoId || r.id))
  let candidates: RawTrackCandidate[] = []
  let newNextToken: string | undefined = undefined
  let newNextPageNum: number | undefined = undefined

  try {
    if (providerType === 'piped') {
      if (!nextPageToken) {
        return {
          newResults: [],
          totalResults: existingResults,
          hasMore: false,
          message: 'No more results available from provider',
        }
      }
      const instUrl = providerInstanceUrl || 'https://pipedapi.ducks.party'
      const res = await queryPipedNextPage(instUrl, nextPageToken, query, 5000, mode)
      candidates = res.candidates
      newNextToken = res.nextpage
    } else if (providerType === 'invidious') {
      const page = nextPageNumber || 2
      const instUrl = providerInstanceUrl || 'https://yt.chocolatemoo53.com'
      candidates = await queryInvidiousInstance(instUrl, query, 5000, mode, page)
      newNextPageNum = page + 1
    } else if (providerType === 'youtube_api') {
      if (!nextPageToken) {
        return {
          newResults: [],
          totalResults: existingResults,
          hasMore: false,
          message: 'No more results available from YouTube API',
        }
      }
      const apiRes = await queryYouTubeDataApi(query, 6000, nextPageToken)
      candidates = apiRes.candidates
      newNextToken = apiRes.nextPageToken
    } else {
      return {
        newResults: [],
        totalResults: existingResults,
        hasMore: false,
        message: 'Current provider does not support pagination',
      }
    }

    const filtered = filterAndDedupeResults(candidates, mode)
    const deduped: SearchResult[] = []
    for (const item of filtered) {
      const idKey = item.youtubeVideoId || item.id
      if (!existingIds.has(idKey)) {
        existingIds.add(idKey)
        deduped.push(item)
      }
    }

    const maxToTake = Math.max(0, 100 - existingResults.length)
    const toAdd = deduped.slice(0, Math.min(20, maxToTake))
    const totalResults = [...existingResults, ...toAdd]
    const hasMore =
      totalResults.length < 100 &&
      (providerType === 'piped' ? Boolean(newNextToken) : true) &&
      toAdd.length > 0

    return {
      newResults: toAdd,
      totalResults,
      nextPageToken: newNextToken,
      nextPageNumber: newNextPageNum,
      hasMore,
      message: toAdd.length === 0 ? 'No more unique tracks found' : undefined,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return {
      newResults: [],
      totalResults: existingResults,
      hasMore: false,
      message: `Failed to load more results: ${msg}`,
    }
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
  const cached = searchCache.get(cacheKey)
  if (cached && Date.now() - cached.at < SEARCH_CACHE_TTL_MS) return { ...cached.response, fromCache: true }
  if (cached) searchCache.delete(cacheKey)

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

  searchCache.set(cacheKey, { at: Date.now(), response })
  return response
}
