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
  spotifyCollection?: SpotifyCollection
  nextPageToken?: string
  nextPageNumber?: number
  providerType?: 'piped' | 'invidious' | 'youtube_api'
  providerInstanceUrl?: string
  hasMore?: boolean
  errorType?: 'not_found' | 'provider_error'
  lastStatusCode?: number
  lastErrorMessage?: string
}

export interface SpotifyImportTrack {
  id: string
  title: string
  artist: string
  duration: number
  status: 'pending' | 'resolving' | 'resolved' | 'not_found'
  thumbnailUrl?: string
}

export interface SpotifyCollection {
  type: 'playlist' | 'album'
  name: string
  id: string
  totalCount: number
  coverUrl?: string
  tracks: SpotifyImportTrack[]
}

export interface LinkParseResult {
  type: 'video' | 'playlist' | 'spotify_track' | 'spotify_collection' | 'rejected' | 'error' | 'query'
  videoId?: string
  playlistId?: string
  query?: string
  message?: string
  spotifyCollectionType?: 'playlist' | 'album'
  spotifyCollectionId?: string
  initialTrack?: Partial<SearchResult>
}

export type SearchMode = 'videos' | 'songs'

export interface ProviderInstance {
  url: string
  type: 'piped' | 'invidious'
}

