/**
 * Serverless handler for YouTube Data API v3 videos.list
 * Reads strictly process.env.YOUTUBE_API_KEY (server-side only, never bundled in client).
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
  const ids = url.searchParams.get('ids') || url.searchParams.get('id')
  if (!ids) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Missing ids parameter' }))
    return
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)

  try {
    const ytUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(
      ids
    )}&key=${encodeURIComponent(apiKey)}`

    const upstream = await fetch(ytUrl, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    })
    clearTimeout(timer)

    if (!upstream.ok) {
      const errText = await upstream.text()
      res.statusCode = upstream.status
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: `YouTube API error: ${upstream.status}`, details: errText }))
      return
    }

    const data = await upstream.json()
    const items = (data.items || []).map((item) => {
      const vid = item.id
      const title = item.snippet?.title || 'Untitled Track'
      const artist = item.snippet?.channelTitle || 'Unknown Artist'
      const duration = parseIso8601Duration(item.contentDetails?.duration)
      const thumbs = item.snippet?.thumbnails
      const thumbnailUrl = thumbs?.high?.url || thumbs?.medium?.url || thumbs?.default?.url || `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`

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
    res.end(JSON.stringify({ items }))
  } catch (err) {
    clearTimeout(timer)
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream error' }))
  }
}
