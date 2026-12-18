import { useState, useEffect, type SyntheticEvent } from 'react'
import type { Track } from '../../types'
import { getTrackArtwork, type ArtworkSize } from '../../utils/trackArtwork'
import { getCachedThumb } from '../../services/search/spotifyThumbResolver'
import { Music } from '../ui'

export interface TrackArtworkProps {
  track?: Partial<Track> | null
  thumbnailUrl?: string
  alt?: string
  className?: string
  iconSize?: 'sm' | 'md' | 'lg'
  size?: ArtworkSize
  fit?: 'cover' | 'contain'
}

export function TrackArtwork({
  track,
  thumbnailUrl,
  alt = '',
  className = '',
  iconSize = 'md',
  size = 'mq',
  fit = 'cover',
}: TrackArtworkProps) {
  const resolveInitial = () => {
    if (track) {
      const url = getTrackArtwork(track, size)
      if (url) return url
      if (track.id?.startsWith('spotify:')) return getCachedThumb(track.id) ?? undefined
      return undefined
    }
    return thumbnailUrl && !thumbnailUrl.includes('mosaic.scdn.co') ? thumbnailUrl : undefined
  }
  const initialUrl = resolveInitial()
  const [imgSrc, setImgSrc] = useState<string | undefined>(initialUrl)
  const [hasError, setHasError] = useState(false)

  // Reset loaded/error state immediately whenever track identity or url changes
  const trackKey = track?.id || track?.youtubeVideoId || thumbnailUrl
  useEffect(() => {
    setImgSrc(resolveInitial())
    setHasError(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey, size, track?.thumbnailUrl, thumbnailUrl])

  const handleLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    // A missing hq720 comes back as YouTube's 120x90 grey placeholder (HTTP 404, but it still decodes): step down.
    if (imgSrc?.includes('/hq720.jpg') && e.currentTarget.naturalWidth <= 120) handleError()
  }

  const handleError = () => {
    if (imgSrc?.includes('/hq720.jpg')) {
      // Fallback from hq720 to mqdefault (16:9)
      setImgSrc(imgSrc.replace('/hq720.jpg', '/mqdefault.jpg'))
    } else if (imgSrc?.includes('/mqdefault.jpg')) {
      // Fallback from mqdefault to hqdefault
      setImgSrc(imgSrc.replace('/mqdefault.jpg', '/hqdefault.jpg'))
    } else {
      setHasError(true)
    }
  }

  if (!imgSrc || hasError) {
    const iconClass =
      iconSize === 'sm' ? 'w-3.5 h-3.5' : iconSize === 'lg' ? 'w-8 h-8' : 'w-5 h-5'
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] ${className}`}
      >
        <Music className={iconClass} />
      </div>
    )
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      width={40}
      height={40}
      loading="lazy"
      decoding="async"
      onLoad={handleLoad}
      onError={handleError}
      className={`${fit === 'contain' ? 'h-full aspect-square max-w-full max-h-full object-contain rounded-xl' : 'w-full h-full object-cover scale-[1.02]'} ${className}`}
    />
  )
}
