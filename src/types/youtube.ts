export type YTPlayerState = -1 | 0 | 1 | 2 | 3 | 5

export const YT_PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const

export interface YTPlayerVars {
  autoplay?: 0 | 1
  controls?: 0 | 1
  enablejsapi?: 0 | 1
  origin?: string
  playsinline?: 0 | 1
  rel?: 0 | 1
  fs?: 0 | 1
  modestbranding?: 0 | 1
}

export interface YTPlayerEvent {
  target: YTPlayer
}

export interface YTOnStateChangeEvent {
  target: YTPlayer
  data: YTPlayerState
}

export interface YTOnErrorEvent {
  target: YTPlayer
  data: number
}

export interface YTPlayerOptions {
  width?: string | number
  height?: string | number
  videoId?: string
  playerVars?: YTPlayerVars
  events?: {
    onReady?: (event: YTPlayerEvent) => void
    onStateChange?: (event: YTOnStateChangeEvent) => void
    onError?: (event: YTOnErrorEvent) => void
  }
}

export interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  stopVideo(): void
  seekTo(seconds: number, allowSeekAhead?: boolean): void
  loadVideoById(videoId: string, startSeconds?: number): void
  cueVideoById(videoId: string, startSeconds?: number): void
  getDuration(): number
  getCurrentTime(): number
  getPlayerState(): YTPlayerState
  setVolume(volume: number): void
  getVolume(): number
  destroy(): void
}

declare global {
  interface Window {
    YT?: {
      Player: new (elementId: string | HTMLElement, options: YTPlayerOptions) => YTPlayer
      PlayerState: {
        UNSTARTED: -1
        ENDED: 0
        PLAYING: 1
        PAUSED: 2
        BUFFERING: 3
        CUED: 5
      }
    }
    onYouTubeIframeAPIReady?: () => void
  }
}
