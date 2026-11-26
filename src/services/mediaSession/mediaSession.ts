import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { cleanArtistName } from '../../utils/cleanArtist'
import { getTrackArtwork } from '../../utils/trackArtwork'
import type { Track } from '../../types'

type PlayerState = ReturnType<typeof usePlayerStore.getState>

export const SEEK_STEP_SECONDS = 10
const POSITION_DRIFT_SECONDS = 2

/** Lock-screen artwork: the song's (the audio upload's thumbnail while an official video plays), never the video's. */
export function songArtwork(track: Track): MediaImage[] {
  const songVideoId = track.audioVideoId || (track.sourceType === 'youtube' ? track.youtubeVideoId : undefined)
  if (songVideoId) {
    const yt = (file: string, sizes: string): MediaImage => ({
      src: `https://i.ytimg.com/vi/${songVideoId}/${file}`,
      sizes,
      type: 'image/jpeg',
    })
    return [yt('mqdefault.jpg', '96x96'), yt('hqdefault.jpg', '192x192'), yt('hqdefault.jpg', '512x512')]
  }
  const art = getTrackArtwork({ ...track, youtubeVideoId: undefined })
  if (art) return [{ src: art, sizes: '512x512' }]
  return [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  ]
}

/** The song's title and artist: the store keeps them while an official video plays (updateTrackMeta guard). */
export function songMetadataInit(track: Track): MediaMetadataInit {
  return {
    title: track.title,
    artist: cleanArtistName(track.artist),
    album: track.album || 'Auralith',
    artwork: songArtwork(track),
  }
}

const clampTime = (seconds: number, s: PlayerState) => {
  const duration = s.duration > 0 ? s.duration : s.currentTrack?.duration || 0
  return Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds)
}

/** Lock-screen / notification actions, mapped to the same store actions as the on-screen buttons. */
export function mediaSessionActions(
  onSeeked: () => void
): Partial<Record<MediaSessionAction, MediaSessionActionHandler>> {
  const player = () => usePlayerStore.getState()
  const seekTo = (seconds: number) => {
    player().seek(clampTime(seconds, player()))
    onSeeked()
  }
  return {
    play: () => void player().play(),
    pause: () => player().pause(),
    previoustrack: () => {
      const res = useQueueStore.getState().smartPrevious(player().currentTime)
      if (res.action === 'play' && res.track) void player().playTrack(res.track)
      else onSeeked()
    },
    nexttrack: () => {
      const next = useQueueStore.getState().next(true)
      if (next) void player().playTrack(next)
    },
    seekto: (d) => {
      if (typeof d.seekTime === 'number') seekTo(d.seekTime)
    },
    seekbackward: (d) => seekTo(player().currentTime - (d.seekOffset || SEEK_STEP_SECONDS)),
    seekforward: (d) => seekTo(player().currentTime + (d.seekOffset || SEEK_STEP_SECONDS)),
  }
}

/**
 * Returns sync(state, force): metadata when the track (or its art) changes, playbackState on every change, and
 * setPositionState on track/duration/play-pause changes or when the position stops matching what the OS
 * extrapolates (a seek, a stall). force (mount, tab visible again, after a lock-screen seek) re-sends everything.
 */
export function createMediaSessionSync(session: MediaSession) {
  let metaKey = ''
  let last = { pos: 0, at: 0, playing: false, duration: 0, trackId: '' }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

  return function sync(s: PlayerState, force: boolean): void {
    const track = s.currentTrack
    if (!track) {
      if (metaKey !== '' || force) session.metadata = null
      metaKey = ''
      session.playbackState = 'none'
      return
    }
    const init = songMetadataInit(track)
    const key = `${track.id}|${init.title}|${init.artist}|${init.artwork?.[0]?.src}`
    if (key !== metaKey || force) {
      session.metadata = new MediaMetadata(init)
      metaKey = key
    }
    session.playbackState = s.isPlaying ? 'playing' : 'paused'

    const duration = s.duration > 0 ? s.duration : track.duration
    if (!(duration > 0) || !Number.isFinite(duration) || typeof session.setPositionState !== 'function') return
    const expected = last.pos + (last.playing ? (now() - last.at) / 1000 : 0)
    const changed =
      force || track.id !== last.trackId || duration !== last.duration || s.isPlaying !== last.playing
    if (!changed && Math.abs(s.currentTime - expected) < POSITION_DRIFT_SECONDS) return
    const position = Math.min(Math.max(0, s.currentTime || 0), duration)
    try {
      session.setPositionState({ duration, position, playbackRate: 1 })
      last = { pos: position, at: now(), playing: s.isPlaying, duration, trackId: track.id }
    } catch {
      // an invalid state (e.g. a duration the browser rejects) only skips this update
    }
  }
}
