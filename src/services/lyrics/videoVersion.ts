import type { Track } from '../../types'
import type { LyricsGrade } from './types'
import { pickBestCandidate, type LrclibResponse } from './lrclibClient'
import { parseLrc } from './lrcParser'

/**
 * An official video this much longer (intro/outro) or shorter (a film cut, played by the user's "Video dekho") than the
 * audio upload is timed differently from the audio's LRC.
 */
export const VIDEO_LENGTH_OFF_AUDIO_SEC = 10
/** A synced LRCLIB candidate whose duration is within this of the video's is taken as timed for the video. */
export const VIDEO_DURATION_TOLERANCE_SEC = 8

export interface PlaybackLyricsPick {
  candidate: LrclibResponse | null
  grade: LyricsGrade
  durationDiff: number
  /** Lyrics are timed for the audio while a longer/shorter official video plays: show "Video version" + "Audio par chalao". */
  videoVersionNotice: boolean
}

/** The official video playing is more than VIDEO_LENGTH_OFF_AUDIO_SEC longer or shorter than the song's audio upload. */
export function isVideoLengthOffAudio(track: Track | null | undefined, playingDuration: number): boolean {
  if (!track || track.resolvedFrom !== 'official' || !track.audioDuration || playingDuration <= 0) return false
  return Math.abs(playingDuration - track.audioDuration) > VIDEO_LENGTH_OFF_AUDIO_SEC
}

const isSynced = (c: LrclibResponse | null | undefined) => Boolean(c?.syncedLyrics && c.syncedLyrics.trim())
const firstLineTimes = (c: LrclibResponse) => parseLrc(c.syncedLyrics || '').slice(0, 3).map((l) => l.time)

/**
 * Picks the lyrics for what is playing. While a longer (or shorter) official video plays and the song has synced lyrics:
 * (a) a synced candidate with the video's duration (±8s) wins, unless its first three line times are the audio
 *     LRC's (an audio-timed copy labelled with the video's length, e.g. LRCLIB 38503482 for DARKHAAST);
 * (b) otherwise the audio's lyrics stay (graded against the audio) and videoVersionNotice is set.
 */
export function pickLyricsForPlayback(
  candidates: LrclibResponse[],
  track: Track,
  playingDuration: number,
  preferRoman: boolean
): PlaybackLyricsPick {
  const pick = (pool: LrclibResponse[], duration: number) =>
    pickBestCandidate(pool, duration, track.title, track.artist, preferRoman)
  const audioDuration = track.audioDuration || 0
  const audioPick = isVideoLengthOffAudio(track, playingDuration) ? pick(candidates, audioDuration) : null
  if (!audioPick || !isSynced(audioPick.candidate)) {
    return { ...pick(candidates, playingDuration), videoVersionNotice: false }
  }
  const audioTimes = firstLineTimes(audioPick.candidate as LrclibResponse)
  const sameAsAudio = (c: LrclibResponse) => {
    const times = firstLineTimes(c)
    return times.length === audioTimes.length && times.every((t, i) => Math.abs(t - (audioTimes[i] ?? 0)) <= 0.5)
  }
  const videoTimed = candidates.filter(
    (c) => isSynced(c) && Math.abs((c.duration || 0) - playingDuration) <= VIDEO_DURATION_TOLERANCE_SEC && !sameAsAudio(c)
  )
  if (videoTimed.length > 0) return { ...pick(videoTimed, playingDuration), videoVersionNotice: false }
  return { ...audioPick, videoVersionNotice: true }
}

/** Same verdict for lyrics restored from the cache (no candidate pool): synced, and not of the video's length. */
export function cachedLyricsNeedVideoNotice(
  track: Track | null | undefined,
  playingDuration: number,
  synced: boolean,
  lyricsDuration: number | undefined
): boolean {
  if (!synced || !isVideoLengthOffAudio(track, playingDuration)) return false
  return !lyricsDuration || Math.abs(lyricsDuration - playingDuration) > VIDEO_DURATION_TOLERANCE_SEC
}
