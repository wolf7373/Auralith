import type { SpotifyCollection, SpotifyImportTrack } from './types'
import { proxifyUrl } from './proxyUrl'

export function extractSpotifyInfo(urlString: string): {
  type: 'playlist' | 'album' | 'track' | null
  id: string | null
} {
  try {
    const url = new URL(urlString.startsWith('http') ? urlString : `https://${urlString}`)
    const parts = url.pathname.split('/').filter(Boolean)
    // /embed/playlist/<id> or /playlist/<id>
    const typeIdx = parts.findIndex((p) => p === 'playlist' || p === 'album' || p === 'track')
    if (typeIdx !== -1 && parts[typeIdx + 1]) {
      const type = parts[typeIdx] as 'playlist' | 'album' | 'track'
      const id = parts[typeIdx + 1]!.split('?')[0] || null
      return { type, id }
    }
  } catch {
    // URL parse error
  }
  return { type: null, id: null }
}

export function parseNextDataHtml(html: string): unknown {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)
  if (!match || !match[1]) {
    throw new Error('Spotify embed parse error: __NEXT_DATA__ script not found in HTML response')
  }
  try {
    return JSON.parse(match[1])
  } catch (err) {
    throw new Error(`Failed to parse Spotify __NEXT_DATA__ JSON: ${err instanceof Error ? err.message : String(err)}`)
  }
}

interface RawSpotifyTrack {
  id?: string
  uri?: string
  title?: string
  name?: string
  subtitle?: string
  artists?: Array<{ name?: string }>
  duration?: number
}

interface RawSpotifyEntity {
  name?: string
  title?: string
  subtitle?: string
  type?: string
  coverArt?: { sources?: Array<{ url?: string }> }
  visualIdentity?: { image?: Array<{ url?: string }> }
  trackList?: RawSpotifyTrack[]
}

interface NextDataPayload {
  props?: {
    pageProps?: {
      state?: {
        data?: {
          entity?: RawSpotifyEntity
        }
      }
    }
  }
}

export async function fetchSpotifyCollection(
  urlOrId: string,
  expectedType: 'playlist' | 'album',
  timeoutMs = 8000
): Promise<SpotifyCollection> {
  const { type, id } = extractSpotifyInfo(urlOrId)
  const collectionType = type === 'album' || expectedType === 'album' ? 'album' : 'playlist'
  const resolvedId = id || urlOrId.trim()

  if (!resolvedId) {
    throw new Error('Invalid Spotify playlist or album URL/ID provided')
  }

  const embedUrl = `https://open.spotify.com/embed/${collectionType}/${resolvedId}`
  const targetUrl = proxifyUrl(embedUrl)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/json,*/*',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    })
    if (!res.ok) {
      throw new Error(`Spotify embed server returned HTTP ${res.status} (${res.statusText})`)
    }

    const html = await res.text()
    const parsed = parseNextDataHtml(html) as NextDataPayload
    const entity = parsed.props?.pageProps?.state?.data?.entity

    if (!entity) {
      throw new Error('Spotify embed payload schema mismatch: entity data missing from __NEXT_DATA__')
    }

    const name = entity.name || entity.title || (collectionType === 'album' ? 'Untitled Album' : 'Untitled Playlist')
    const coverUrl =
      entity.coverArt?.sources?.[0]?.url ||
      entity.visualIdentity?.image?.[0]?.url ||
      undefined
    const rawTracks = Array.isArray(entity.trackList) ? entity.trackList : []
    const totalCount = rawTracks.length

    if (totalCount === 0) {
      throw new Error(`Spotify ${collectionType} contains 0 accessible tracks`)
    }

    const tracks: SpotifyImportTrack[] = rawTracks.slice(0, 100).map((t, idx) => {
      const trackTitle = t.title || t.name || `Track ${idx + 1}`
      const trackArtist =
        t.subtitle || t.artists?.[0]?.name || entity.subtitle || 'Unknown Artist'
      const durationSecs = t.duration && t.duration > 0 ? Math.round(t.duration / 1000) : 0

      return {
        id: t.uri || t.id || `spotify-${resolvedId}-${idx}`,
        title: trackTitle,
        artist: trackArtist,
        duration: durationSecs,
        status: 'pending',
        thumbnailUrl: collectionType === 'album' ? coverUrl : undefined,
      }
    })

    return {
      type: collectionType,
      name,
      id: resolvedId,
      totalCount,
      coverUrl,
      tracks,
    }
  } finally {
    clearTimeout(timer)
  }
}

