import { useEffect, useRef, useState } from 'react'
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { ListPlus, PressScale, Video, VideoOff, motion } from '../ui'
import { LikeButton } from './LikeButton'
import { SleepTimerControl } from './SleepTimerControl'
import { ShareTrackButton } from './ShareTrackButton'
import { AddToPlaylistModal } from '../library/AddToPlaylistModal'

const RAYS = Array.from({ length: 8 }, (_, i) => i * 45)

/** A short burst of rays around the heart when a song is liked. */
function SparkBurst() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {RAYS.map((deg) => (
        <span key={deg} className="absolute left-1/2 top-1/2 w-0 h-0" style={{ transform: `rotate(${deg}deg)` }}>
          <motion.span
            className="absolute -top-[1.5px] left-0 h-[3px] w-2.5 rounded-full bg-[var(--like)] origin-left"
            initial={{ x: 10, opacity: 1, scaleX: 1 }}
            animate={{ x: 30, opacity: 0, scaleX: 0.2 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          />
        </span>
      ))}
    </span>
  )
}

const ROUND = 'w-12 h-12 rounded-full glass border border-[var(--border-subtle)]'
/** Same look for the shared buttons that bring their own size and shape. */
const ROUND_FORCED = '!w-12 !h-12 !px-0 !rounded-full justify-center glass border !border-[var(--border-subtle)]'

interface NowPlayingActionsProps {
  track: Track | null
  isYouTube: boolean
  isVideoShown: boolean
  onToggleVideo: () => void
}

/** Like (with a spark), add to playlist, sleep timer, share, video on/off. */
export function NowPlayingActions({ track, isYouTube, isVideoShown, onToggleVideo }: NowPlayingActionsProps) {
  const isLiked = useLibraryStore((s) => (track ? s.likedTrackIds.includes(track.id) : false))
  const [burst, setBurst] = useState(0)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const wasLiked = useRef(isLiked)
  const trackId = useRef(track?.id)

  useEffect(() => {
    // Burst only when this song turns liked, not when another (already liked) song comes on.
    if (isLiked && !wasLiked.current && trackId.current === track?.id) setBurst((n) => n + 1)
    wasLiked.current = isLiked
    trackId.current = track?.id
  }, [isLiked, track?.id])

  return (
    <div className="w-full flex items-center justify-between" role="group" aria-label="Song actions">
      <span className="relative">
        {track ? <LikeButton track={track} className={ROUND} /> : <span className={`block ${ROUND} opacity-40`} />}
        {burst > 0 && <SparkBurst key={burst} />}
      </span>
      <PressScale>
        <button
          type="button"
          onClick={() => setPlaylistOpen(true)}
          disabled={!track}
          className={`${ROUND} flex items-center justify-center text-[var(--text-primary)] disabled:opacity-40 cursor-pointer`}
          aria-label="Add to playlist"
          title="Add to playlist"
        >
          <ListPlus className="w-5 h-5" />
        </button>
      </PressScale>
      <SleepTimerControl className={ROUND_FORCED} showBadge={false} />
      <ShareTrackButton track={track} compact className={`${ROUND_FORCED} !text-[var(--text-primary)]`} />
      <PressScale>
        <button
          type="button"
          onClick={onToggleVideo}
          disabled={!isYouTube}
          aria-pressed={isVideoShown}
          className={`${ROUND} flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            isVideoShown ? 'text-[var(--color-primary)]' : 'text-[var(--text-primary)]'
          }`}
          aria-label={isVideoShown ? 'Show the cover' : 'Show the video'}
          title={isYouTube ? (isVideoShown ? 'Show the cover' : 'Show the video') : 'Video is only for YouTube songs'}
        >
          {isVideoShown ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
        </button>
      </PressScale>
      {playlistOpen && <AddToPlaylistModal open={playlistOpen} track={track} onClose={() => setPlaylistOpen(false)} />}
    </div>
  )
}
