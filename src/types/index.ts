export * from './youtube'

export type AudioSourceType = 'youtube' | 'local'

export interface Track {
  id: string
  title: string
  artist: string
  album?: string
  duration: number
  sourceType: AudioSourceType
  sourceUrl?: string
  localFile?: File | Blob
  youtubeVideoId?: string
  audioVideoId?: string
  resolvedFrom?: 'official' | 'audio'
  /** The resolver found no official video (or timed out), so the full-length audio upload plays. Not set when the user chose audio only. */
  officialVideoMissing?: boolean
  /** Length of the audio upload (the song) while an official video plays: `duration` then becomes the video's length. */
  audioDuration?: number
  dockTier?: 'A' | 'B' | 'C'
  channelVerified?: boolean
  thumbnailUrl?: string
  localFileId?: string
  createdAt: number
}

export interface Playlist {
  id: string
  name: string
  description?: string
  trackIds: string[]
  createdAt: number
  updatedAt: number
}
