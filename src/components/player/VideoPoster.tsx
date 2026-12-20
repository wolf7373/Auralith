import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePlayerStore } from '../../stores/playerStore'
import { getTrackArtwork } from '../../utils/trackArtwork'
import type { Track } from '../../types'

const CONTAINER_ID = 'yt-player-container'
const MOUNT_ID = 'yt-player-mount' // created inside the container by YouTubeAdapter.ensurePlayer()
const EMBED_BLOCKED_TEXT = 'Video unavailable here — playing audio'

type YtLike = { get?: (id: string) => { getPlayerState?: () => number; getVideoData?: () => { video_id?: string } } | undefined }

const isEmbedError = (message: string | null) => Boolean(message && /101|150|embed/i.test(message))

/** The video the YouTube player is showing frames of (YT state 1 = PLAYING), else null. */
function ytPlayingVideoId(): string | null {
  try {
    const player = (window.YT as unknown as YtLike | undefined)?.get?.(MOUNT_ID)
    if (player?.getPlayerState?.() !== 1) return null
    return player.getVideoData?.()?.video_id || null
  } catch {
    return null
  }
}

const framedVideoId = (s: ReturnType<typeof usePlayerStore.getState>): string | null => {
  const id = s.currentTrack?.youtubeVideoId
  return s.status === 'playing' && id && ytPlayingVideoId() === id ? id : null
}

/**
 * youtubeVideoId whose first frame has been seen. Store status alone is not enough (NowPlayingView sets
 * 'playing' optimistically on Play), so the player itself must report state 1 for that video. Once set it
 * stays through buffering (3) and pause; a different youtubeVideoId (next track, fallback) no longer matches.
 */
function useFirstFrameVideoId(): string | null {
  const [framedId, setFramedId] = useState<string | null>(() => framedVideoId(usePlayerStore.getState()))

  useEffect(
    () =>
      usePlayerStore.subscribe((s) => {
        const id = framedVideoId(s)
        if (id) setFramedId(id)
      }),
    []
  )

  return framedId
}

/** The track's own artwork (same mq URL the lists already loaded, so it paints at once), plus hq on top. */
function posterUrls(track: Track): [string | undefined, string | undefined] {
  const art = { ...track, youtubeVideoId: track.audioVideoId || track.youtubeVideoId }
  return [getTrackArtwork(art, 'mq'), getTrackArtwork(art, 'hq')]
}

interface VideoPosterProps {
  /** Video mode is on for a YouTube track and #yt-player-container exists. */
  active: boolean
}

/**
 * The track's thumbnail over the video until its first frame, so the player box is never an empty black
 * rectangle (loading, autoplay-blocked, or after a reload before Play). Rendered inside #yt-player-container,
 * above the iframe, so it follows the container onto whichever anchor it sits over. Fades out in 200ms.
 */
export function VideoPoster({ active }: VideoPosterProps) {
  const track = usePlayerStore((s) => s.currentTrack)
  const isEmbedBlocked = usePlayerStore((s) => s.isEmbedBlocked || isEmbedError(s.errorMessage))
  const framedId = useFirstFrameVideoId()

  const container = active ? document.getElementById(CONTAINER_ID) : null
  if (!container || !track) return null

  const visible = isEmbedBlocked || !framedId || framedId !== track.youtubeVideoId
  const [mq, hq] = posterUrls(track)

  return createPortal(
    <div
      data-testid="video-poster"
      data-visible={visible}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none bg-[var(--bg-elevated)]"
      style={{
        zIndex: 'var(--z-video-poster)',
        opacity: visible ? 1 : 0,
        transition: visible ? 'none' : 'opacity 200ms ease-out',
      }}
    >
      {mq && <img src={mq} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover blur-xl opacity-60 scale-110" />}
      {mq && <img src={mq} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain" />}
      {hq && hq !== mq && <img src={hq} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain" />}
      {isEmbedBlocked && (
        <span
          data-testid="poster-embed-blocked"
          className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[var(--color-danger)] text-[var(--on-accent)] text-xs font-semibold shadow-xl whitespace-nowrap"
        >
          {EMBED_BLOCKED_TEXT}
        </span>
      )}
    </div>,
    container
  )
}
