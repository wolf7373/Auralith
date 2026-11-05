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
