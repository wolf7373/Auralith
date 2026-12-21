import type { AudioSourceType, Track } from '../types'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'

export interface TrackSnapshot {
  id: string
  title: string
  artist: string
  thumbnail?: string
  duration: number
  youtubeVideoId?: string
  audioVideoId?: string
  spotifyId?: string
  source: AudioSourceType | 'spotify'
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export interface Playlist {
  id: string
  name: string
  description?: string
  trackIds: string[]
  tracks?: TrackSnapshot[]
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export interface HistoryItem {
  track: TrackSnapshot
  playedAt: number
}

export function toTrackSnapshot(track: Track | TrackSnapshot): TrackSnapshot {
  const now = Date.now()
  const snap = track as TrackSnapshot
  const fullTrack = track as Track

  const rawThumb = snap.thumbnail || fullTrack.thumbnailUrl
  const safeThumb = rawThumb && !rawThumb.includes('mosaic.scdn.co') ? rawThumb : undefined

  return {
    id: track.id,
    title: track.title || 'Unknown Title',
    artist: track.artist || 'Unknown Artist',
    thumbnail: safeThumb,
    duration: track.duration || 0,
    youtubeVideoId: snap.youtubeVideoId || fullTrack.youtubeVideoId,
    audioVideoId: snap.audioVideoId || fullTrack.audioVideoId,
    spotifyId: snap.spotifyId,
    source: (snap.source || fullTrack.sourceType || 'youtube') as AudioSourceType,
    createdAt: snap.createdAt || now,
    updatedAt: now,
    deletedAt: snap.deletedAt,
  }
}

export function snapshotToTrack(snap: TrackSnapshot): Track {
  return {
    id: snap.id,
    title: snap.title,
    artist: snap.artist,
    duration: snap.duration,
    sourceType: (snap.source === 'local' ? 'local' : 'youtube') as AudioSourceType,
    youtubeVideoId: snap.youtubeVideoId,
    audioVideoId: snap.audioVideoId,
    thumbnailUrl: snap.thumbnail,
    createdAt: snap.createdAt,
    localFileId: snap.id.replace(/^local:/, ''),
  }
}

export function vaultMetaToTrack(meta: VaultAudioMetadata): Track {
  return {
    id: `local:${meta.id}`,
    title: meta.title,
    artist: meta.artist,
    duration: meta.duration,
    sourceType: 'local',
    localFileId: meta.id,
    createdAt: meta.addedAt,
  }
}

