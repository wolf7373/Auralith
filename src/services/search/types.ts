import type { Track } from '../../types'

export interface SearchResult extends Track {
  youtubeVideoId: string
  sourceType: 'youtube'
}

export interface SearchResponse {
  results: SearchResult[]
  provider: string
  failedProviders: string[]
  fromCache?: boolean
  correctedQuery?: string
}

export interface LinkParseResult {
  type: 'video' | 'playlist' | 'spotify_track' | 'rejected' | 'error' | 'query'
  videoId?: string
  playlistId?: string
  query?: string
  message?: string
  initialTrack?: Partial<SearchResult>
}

export type SearchMode = 'videos' | 'songs'

export interface ProviderInstance {
  url: string
  type: 'piped' | 'invidious'
}

