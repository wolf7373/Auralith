import { describe, it, expect, afterEach } from 'vitest'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import type { Track } from '../types'

// DARKHAAST: the song (audio upload -3vUz7QPljM) and the official video playing for it (LMnJp_dSdnw).
const song: Track = {
  id: 'yt--3vUz7QPljM', title: 'DARKHAAST (feat. Sunidhi Chauhan & Arijit Singh)', artist: 'Mithoon', duration: 375,
  sourceType: 'youtube', youtubeVideoId: '-3vUz7QPljM', createdAt: 0,
}
const playingOfficial: Track = { ...song, youtubeVideoId: 'LMnJp_dSdnw', audioVideoId: '-3vUz7QPljM', resolvedFrom: 'official', audioDuration: 375 }
const videoMeta = { title: 'DARKHAAST Full Video Song |  SHIVAAY | Arijit Singh & Sunidhi Chauhan | Ajay Devgn | T-Series', artist: 'T-Series' }

// What YouTubeAdapter.extractMetadata does once the video's metadata is known (the adapter itself is not changed).
const adapterWritesMeta = (id: string) => {
  usePlayerStore.getState().updateTrackMeta(id, videoMeta)
  useQueueStore.getState().updateTrackMeta(id, videoMeta)
}

describe('queue keeps the song\'s title while its official video plays (round 9)', () => {
  afterEach(() => {
    usePlayerStore.setState({ currentTrack: null })
    useQueueStore.setState({ queue: [], originalQueue: [] })
  })

  it('official video playing: the queue item (and its shuffle copy) keep the song\'s title and artist', () => {
    useQueueStore.setState({ queue: [song], originalQueue: [song] })
    usePlayerStore.setState({ currentTrack: playingOfficial })
    adapterWritesMeta(song.id)
    for (const t of [useQueueStore.getState().queue[0], useQueueStore.getState().originalQueue[0]])
      expect(t).toMatchObject({ title: song.title, artist: 'Mithoon' })
    expect(usePlayerStore.getState().currentTrack).toMatchObject({ title: song.title, artist: 'Mithoon' })
  })

  it('next, then previous back to DARKHAAST: the replay starts from the song\'s title (what LRCLIB is searched with)', () => {
    const other: Track = { ...song, id: 'yt-other', title: 'AGAR TUM SAATH HO', artist: 'Arijit Singh', youtubeVideoId: 'other' }
    useQueueStore.setState({ queue: [song, other], originalQueue: [], currentIndex: 0 })
    usePlayerStore.setState({ currentTrack: playingOfficial })
    adapterWritesMeta(song.id)
    usePlayerStore.setState({ currentTrack: other }) // next
    useQueueStore.setState({ currentIndex: 1 })
    const back = useQueueStore.getState().queue[0] // previous
    expect(back).toMatchObject({ title: song.title, artist: 'Mithoon' })
  })

  it('audio playback (not official) still takes the uploader\'s metadata, as before', () => {
    useQueueStore.setState({ queue: [song], originalQueue: [] })
    usePlayerStore.setState({ currentTrack: { ...song, resolvedFrom: 'audio' } })
    useQueueStore.getState().updateTrackMeta(song.id, { title: 'DARKHAAST', artist: 'Mithoon - Topic' })
    expect(useQueueStore.getState().queue[0]).toMatchObject({ title: 'DARKHAAST', artist: 'Mithoon - Topic' })
  })
})
