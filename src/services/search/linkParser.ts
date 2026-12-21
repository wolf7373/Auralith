import type { LinkParseResult, SearchResult } from './types'
import { getSearchInstances } from './instances'
import { filterAndDedupeResults, type RawTrackCandidate } from './filter'
import { runWithImportLimit } from './importConcurrency'

export function parseLinkUrl(input: string): LinkParseResult {
  const trimmed = input.trim()
  if (!trimmed) {
    return { type: 'error', message: 'Empty input provided' }
  }

  // Check if string is an URL
  if (!/^https?:\/\//i.test(trimmed) && !/^(www\.)?(youtube\.com|youtu\.be|spotify\.com)/i.test(trimmed)) {
    return { type: 'query', query: trimmed }
  }

  try {
    const urlString = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const url = new URL(urlString)
    const host = url.hostname.toLowerCase()
    const path = url.pathname

    // 1. YouTube Shorts check (must be rejected)
    if ((host.includes('youtube.com') || host.includes('youtu.be')) && path.includes('/shorts/')) {
      return {
        type: 'rejected',
        message: 'YouTube Shorts are not supported as music tracks.',
      }
    }

    // 2. YouTube Playlist check
    if (host.includes('youtube.com') && url.searchParams.has('list')) {
      const playlistId = url.searchParams.get('list')!
      return { type: 'playlist', playlistId }
    }

    // 3. YouTube standard watch video or youtu.be short link
    if (host.includes('youtube.com') && (path === '/watch' || path.startsWith('/watch/'))) {
      const v = url.searchParams.get('v')
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return { type: 'video', videoId: v }
    }
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const v = path.slice(1).split('/')[0]?.split('?')[0]
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return { type: 'video', videoId: v }
    }

    // 5. Spotify Links
    if (host.includes('spotify.com')) {
      if (path.includes('/playlist/')) {
        const id = path.split('/playlist/')[1]?.split('?')[0]?.split('/')[0]
        if (id) {
          return {
            type: 'spotify_collection',
            spotifyCollectionType: 'playlist',
            spotifyCollectionId: id,
            query: urlString,
          }
        }
      }
      if (path.includes('/album/')) {
        const id = path.split('/album/')[1]?.split('?')[0]?.split('/')[0]
        if (id) {
          return {
            type: 'spotify_collection',
            spotifyCollectionType: 'album',
            spotifyCollectionId: id,
            query: urlString,
          }
        }
      }
      if (path.includes('/track/')) {
        return { type: 'spotify_track', query: urlString }
      }
      return {
        type: 'rejected',
        message: 'Unsupported Spotify link. Please paste a track, playlist, or album link.',
      }
    }

    return {
      type: 'error',
      message: 'Unrecognized URL. Please provide a YouTube video/playlist link or a Spotify track link.',
    }
  } catch {
    return {
      type: 'error',
      message: 'Invalid URL format.',
    }
  }
}

export const MAX_YT_PLAYLIST_TRACKS = 500
export const MAX_YT_PLAYLIST_PAGES = 5

export interface PlaylistPageResult {
  tracks: SearchResult[]
  instanceUrl?: string
}

/**
 * Loads one page of videos from a YouTube playlist via Invidious instances.
 */
export async function fetchPlaylistPage(
  playlistId: string,
  page = 1,
  signal?: AbortSignal,
  preferredInstanceUrl?: string,
): Promise<PlaylistPageResult> {
  const all = getSearchInstances()
  const instances = preferredInstanceUrl
    ? [...all.filter((i) => i.url === preferredInstanceUrl), ...all.filter((i) => i.url !== preferredInstanceUrl)]
    : all

  for (const inst of instances) {
    if (signal?.aborted) return { tracks: [] }
    try {
      const tracks = await runWithImportLimit(async (sig) => {
        const controller = new AbortController()
        const onAbort = () => controller.abort()
        sig?.addEventListener('abort', onAbort, { once: true })
        const t = setTimeout(() => controller.abort(), 4000)
        try {
          const suffix = page > 1 ? `?page=${page}` : ''
          const endpoint = `${inst.url.replace(/\/$/, '')}/api/v1/playlists/${encodeURIComponent(playlistId)}${suffix}`
          const res = await fetch(endpoint, { signal: controller.signal, headers: { Accept: 'application/json' } })
          if (!res.ok) return []
          const data = (await res.json()) as { videos?: Array<{ videoId?: string; title?: string; author?: string; lengthSeconds?: number }> }
          if (!Array.isArray(data.videos) || data.videos.length === 0) return []
          const raw: RawTrackCandidate[] = data.videos.map((v) => ({
            videoId: v.videoId,
            title: v.title,
            author: v.author,
            duration: v.lengthSeconds,
          }))
          return filterAndDedupeResults(raw)
        } finally {
          clearTimeout(t)
          sig?.removeEventListener('abort', onAbort)
        }
      }, signal)
      if (tracks.length > 0) return { tracks, instanceUrl: inst.url }
    } catch {
      if (signal?.aborted) return { tracks: [] }
      // Try next instance
    }
  }

  return { tracks: [] }
}

/**
 * Loads page 1 of a YouTube playlist.
 */
export async function fetchPlaylistTracks(playlistId: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const { tracks } = await fetchPlaylistPage(playlistId, 1, signal)
  return tracks
}

/**
 * Resolves a Spotify track link to its title and artist via Spotify public oEmbed.
 */
export async function fetchSpotifyTrackMeta(
  spotifyUrl: string
): Promise<{ title: string; artist?: string } | null> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 4000)

  try {
    const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`
    const res = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) return null
    const data = (await res.json()) as { title?: string }
    if (typeof data?.title === 'string' && data.title.trim()) {
      return { title: data.title.trim() }
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
  }
}
