/**
 * Serverless handler for YouTube Data API v3 search.list + videos.list.
 * Reads strictly process.env.YOUTUBE_API_KEY (server-side only, never bundled in client).
 * Normalizes output to Track / SearchResult shape.
 */

function parseIso8601Duration(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return 0
  const match = durationStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return 0
  const hours = parseInt(match[1] || '0', 10)
  const minutes = parseInt(match[2] || '0', 10)
  const seconds = parseInt(match[3] || '0', 10)
  return hours * 3600 + minutes * 60 + seconds
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Method Not Allowed' }))
    return
  }

  const apiKey = process.env.YOUTUBE_API_KEY
  if (!apiKey) {
    res.statusCode = 503
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'YouTube API key not configured on server' }))
    return
  }

  const url = new URL(req.url, 'http://localhost')
  const q = url.searchParams.get('q')
  const pageToken = url.searchParams.get('pageToken') || ''

  if (!q) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Missing q parameter' }))
    return
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)

  try {
    const pageTokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=20&q=${encodeURIComponent(
      q
    )}${pageTokenParam}&key=${encodeURIComponent(apiKey)}`

    const searchRes = await fetch(searchUrl, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    })

    if (!searchRes.ok) {
      clearTimeout(timer)
      const errText = await searchRes.text()
      const isQuota = searchRes.status === 403 && errText.includes('quotaExceeded')
      res.statusCode = isQuota ? 429 : searchRes.status
      res.setHeader('Content-Type', 'application/json')
      res.end(
        JSON.stringify({
          error: isQuota ? 'YouTube API quota exceeded (10,000 units/day limit)' : `YouTube API error: ${searchRes.status}`,
          details: errText,
        })
      )
      return
    }

    const searchData = await searchRes.json()
    const rawItems = (searchData.items || []).filter((item) => item.id?.videoId)
    const videoIds = rawItems.map((item) => item.id.videoId)
    const nextPageToken = searchData.nextPageToken || undefined

    // Optional duration enrichment via videos.list
    const durationMap = new Map()
    if (videoIds.length > 0) {
      try {
        const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(
          videoIds.join(',')
        )}&key=${encodeURIComponent(apiKey)}`
        const vRes = await fetch(videosUrl, { signal: ctrl.signal })
        if (vRes.ok) {
          const vData = await vRes.json()
          for (const vItem of vData.items || []) {
            if (vItem.id && vItem.contentDetails?.duration) {
              durationMap.set(vItem.id, parseIso8601Duration(vItem.contentDetails.duration))
            }
          }
        }
      } catch {
        // Enrichment failure is non-fatal
      }
    }
    clearTimeout(timer)

    const results = rawItems.map((item) => {
      const vid = item.id.videoId
      const title = item.snippet?.title || 'Untitled Track'
      const artist = item.snippet?.channelTitle || 'Unknown Artist'
      const duration = durationMap.get(vid) || 0
      const thumbs = item.snippet?.thumbnails
      const thumbnailUrl =
        thumbs?.high?.url || thumbs?.medium?.url || thumbs?.default?.url || `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`

      return {
        id: `yt-${vid}`,
        title,
        artist,
        duration,
        sourceType: 'youtube',
        youtubeVideoId: vid,
        audioVideoId: vid,
        resolvedFrom: 'audio',
        thumbnailUrl,
        channelVerified: false,
        createdAt: Date.now(),
      }
    })

    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=43200')
    res.end(
      JSON.stringify({
        results,
        provider: 'YouTube Data API v3',
        nextPageToken,
      })
    )
  } catch (err) {
    clearTimeout(timer)
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream error' }))
  }
}
