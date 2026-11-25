import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { LyricsView } from '../components/player/LyricsView'
import { VIDEO_VERSION_NOTICE_TEXT, AUDIO_SYNC_BUTTON_TEXT } from '../components/player/VideoVersionLyricsNotice'
import { usePlayerStore } from '../stores/playerStore'
import { useLyricsStore } from '../stores/lyricsStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useQueueStore } from '../stores/queueStore'
import { pickLyricsForPlayback, parseLrc, type LrclibResponse } from '../services/lyrics'
import type { Track } from '../types'

// DARKHAAST as the round 8 browser run saw it: audio upload -3vUz7QPljM 375s, official video LMnJp_dSdnw 432s.
const audioLrc = '[00:08.88]Iss qadar tu mujhe pyaar kar\n[00:16.34]Jisey kabhi na main sakoon\n[00:20.61]Phir bhula'
const audio375: LrclibResponse = { id: 33895215, trackName: 'darkhaast', artistName: 'mithoon', duration: 375, syncedLyrics: audioLrc }
// LRCLIB 38503482: the audio's timing (first line 8.88s) labelled with the video's 432s.
const relabelled432: LrclibResponse = { id: 38503482, trackName: 'darkhaast', artistName: 'Mithoon', duration: 432, syncedLyrics: audioLrc }
// An LRC timed for the video: first lines where the video's captions put them (~12s intro).
const videoTimed430: LrclibResponse = {
  id: 1, trackName: 'Darkhaast', artistName: 'Mithoon', duration: 430,
  syncedLyrics: '[00:20.80]Iss qadar tu mujhe pyaar kar\n[00:28.00]Jisey kabhi na main sakoon\n[00:32.08]Phir bhula',
}
const darkhaast: Track = {
  id: 'yt--3vUz7QPljM', title: 'DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)', artist: 'Mithoon', duration: 375,
  sourceType: 'youtube', youtubeVideoId: 'LMnJp_dSdnw', audioVideoId: '-3vUz7QPljM', resolvedFrom: 'official',
  audioDuration: 375, createdAt: 0,
}

const notice = () => screen.queryByTestId('video-version-lyrics-notice')
const realSwitch = usePlayerStore.getState().setAudioOnlyForCurrentTrack

describe('lyrics vs a longer official video (round 8)', () => {
  it('picks the audio LRC and flags the notice when no candidate is timed for the video (relabelled copy rejected)', () => {
    const pick = pickLyricsForPlayback([relabelled432, audio375], darkhaast, 432, false)
    expect(pick).toMatchObject({ grade: 'exact', durationDiff: 0, videoVersionNotice: true })
    expect(pick.candidate?.id).toBe(33895215)
  })

  it('takes a synced candidate of the video duration (±8s) with its own timing', () => {
    const pick = pickLyricsForPlayback([audio375, relabelled432, videoTimed430], darkhaast, 432, false)
    expect(pick).toMatchObject({ grade: 'exact', durationDiff: 2, videoVersionNotice: false })
    expect(pick.candidate?.id).toBe(1)
  })

  it('no notice when video == audio length, for audio playback, or without synced lyrics', () => {
    const satranga = { ...darkhaast, id: 'yt-YCwP7X42wfw', title: 'Satranga', artist: 'Arijit Singh', duration: 272, audioDuration: 272 }
    expect(pickLyricsForPlayback([{ ...audio375, duration: 272 }], satranga, 270, false).videoVersionNotice).toBe(false)
    expect(pickLyricsForPlayback([audio375], { ...darkhaast, resolvedFrom: 'audio' }, 432, false).videoVersionNotice).toBe(false)
    const plainOnly = { ...audio375, syncedLyrics: null, plainLyrics: 'Iss qadar tu mujhe pyaar kar' }
    expect(pickLyricsForPlayback([plainOnly], darkhaast, 432, false).videoVersionNotice).toBe(false)
  })

  describe('store + lyrics header', () => {
    const switchSpy = vi.fn()

    beforeEach(() => {
      switchSpy.mockReset()
      useSettingsStore.setState({ autoSwitchAudioOnMismatch: false })
      usePlayerStore.setState({ currentTrack: darkhaast, duration: 375, currentTime: 0, setAudioOnlyForCurrentTrack: switchSpy })
      useQueueStore.setState({ queue: [{ ...darkhaast, youtubeVideoId: '-3vUz7QPljM', resolvedFrom: undefined }] })
      useLyricsStore.setState({
        currentTrackId: darkhaast.id, status: 'synced', source: 'lrclib', lines: parseLrc(audioLrc), grade: 'exact',
        durationDiff: 0, isApproximate: false, cachedCandidates: [audio375, relabelled432], lyricsDuration: 375,
        videoVersionNotice: false,
      })
    })

    afterEach(() => {
      usePlayerStore.setState({ setAudioOnlyForCurrentTrack: realSwitch })
      useQueueStore.setState({ queue: [] })
    })

    it('DARKHAAST video 432s vs audio 375s: chip + one-click audio button, nothing switches by itself', () => {
      expect(useSettingsStore.getState().autoSwitchAudioOnMismatch).toBe(false) // default OFF
      render(<LyricsView />)
      expect(notice()).toBeNull()

      act(() => usePlayerStore.getState().setDuration(432))
      expect(notice()).toHaveTextContent(VIDEO_VERSION_NOTICE_TEXT)
      expect(useLyricsStore.getState()).toMatchObject({ grade: 'exact', videoVersionNotice: true, lyricsDuration: 375 })
      expect(useLyricsStore.getState().lines[0]?.time).toBe(8.88)
      expect(screen.queryByText('Lyrics is video se match nahi')).toBeNull() // no second banner
      expect(switchSpy).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: AUDIO_SYNC_BUTTON_TEXT }))
      expect(switchSpy).toHaveBeenCalledTimes(1)
    })

    it('the official video\'s title, channel and length do not replace the song\'s', () => {
      act(() => usePlayerStore.getState().updateTrackMeta(darkhaast.id, { title: 'DARKHAAST Full Video Song | SHIVAAY', artist: 'T-Series' }))
      act(() => usePlayerStore.getState().setDuration(432))
      expect(usePlayerStore.getState().currentTrack).toMatchObject({ title: darkhaast.title, artist: 'Mithoon', duration: 432, audioDuration: 375 })
      expect(useQueueStore.getState().queue[0]?.duration).toBe(375)
    })

    it('a candidate timed for the video is used instead: no chip', () => {
      useLyricsStore.setState({ cachedCandidates: [audio375, relabelled432, videoTimed430] })
      render(<LyricsView variant="spotify" />)
      act(() => usePlayerStore.getState().setDuration(432))
      expect(useLyricsStore.getState().lines[0]?.time).toBe(20.8)
      expect(notice()).toBeNull()
    })

    it('video == audio length (Satranga 270s vs 272s): no chip', () => {
      usePlayerStore.setState({ currentTrack: { ...darkhaast, duration: 272, audioDuration: 272 } })
      useLyricsStore.setState({ cachedCandidates: [{ ...audio375, duration: 272 }] })
      render(<LyricsView />)
      act(() => usePlayerStore.getState().setDuration(270))
      expect(useLyricsStore.getState().videoVersionNotice).toBe(false)
      expect(notice()).toBeNull()
    })

    it('after "Audio par chalao" the audio (374s) plays: chip gone; cached lyrics get the same verdict', () => {
      render(<LyricsView />)
      act(() => usePlayerStore.getState().setDuration(432))
      expect(notice()).not.toBeNull()
      act(() => usePlayerStore.setState({ currentTrack: { ...darkhaast, duration: 432, youtubeVideoId: '-3vUz7QPljM', resolvedFrom: 'audio' } }))
      expect(notice()).toBeNull()
      act(() => usePlayerStore.getState().setDuration(374))
      expect(useLyricsStore.getState().videoVersionNotice).toBe(false)

      // Lyrics restored from the cache (no candidate pool): official video again -> notice from the lyrics' own length.
      act(() => {
        usePlayerStore.setState({ currentTrack: darkhaast })
        useLyricsStore.setState({ cachedCandidates: [], videoVersionNotice: false, lyricsDuration: 375 })
        usePlayerStore.getState().setDuration(432)
      })
      expect(notice()).toHaveTextContent(VIDEO_VERSION_NOTICE_TEXT)
    })

    it('with "auto switch audio on mismatch" turned on, the audio is played without a click', () => {
      useSettingsStore.setState({ autoSwitchAudioOnMismatch: true })
      act(() => usePlayerStore.getState().setDuration(432))
      expect(switchSpy).toHaveBeenCalledTimes(1)
    })
  })
})
