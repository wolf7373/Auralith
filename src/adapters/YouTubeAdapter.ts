import type { Track, AudioSourceType, YTPlayer, YTPlayerState } from '../types'
import type { PlaybackAdapter, PlaybackAdapterEvents } from './types'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'

export class YouTubeAdapter implements PlaybackAdapter {
  readonly sourceType: AudioSourceType = 'youtube'
  private player: YTPlayer | null = null
  private events: PlaybackAdapterEvents | null = null
  private readyPromise: Promise<void> | null = null
  private pollInterval: number | null = null
  private isDestroyed = false
  private currentTrack: Track | null = null

  constructor() {
    // Eagerly pre-initialize YouTube player on browser load so it is ready before user click
    if (typeof window !== 'undefined') {
      void this.ensurePlayer().catch(() => {})
    }
  }

  setEventListeners(events: PlaybackAdapterEvents | null): void {
    this.events = events
  }

  private ensurePlayer(): Promise<void> {
    if (this.readyPromise) return this.readyPromise

    this.readyPromise = new Promise<void>((resolve, reject) => {
      if (typeof window === 'undefined') {
        resolve()
        return
      }

      const initYTPlayer = () => {
        try {
          // Mount outside React tree
          let container = document.getElementById('yt-player-container')
          if (!container) {
            container = document.createElement('div')
            container.id = 'yt-player-container'
            container.style.position = 'fixed'
            container.style.bottom = '0px'
            container.style.right = '0px'
            container.style.width = '200px'
            container.style.height = '112px'
            container.style.opacity = '0.001'
            container.style.pointerEvents = 'none'
            container.style.zIndex = '-1'
            document.body.appendChild(container)
          }

          let mount = document.getElementById('yt-player-mount')
          if (!mount) {
            mount = document.createElement('div')
            mount.id = 'yt-player-mount'
            container.appendChild(mount)
          }

          if (!window.YT || !window.YT.Player) {
            reject(new Error('YouTube API not available on window.YT'))
            return
          }

          this.player = new window.YT.Player(mount, {
            width: 1,
            height: 1,
            playerVars: {
              autoplay: 0,
              controls: 0,
              enablejsapi: 1,
              playsinline: 1,
              rel: 0,
              ...(window.location.protocol === 'https:' ? { origin: window.location.origin } : {}),
            },
            events: {
              onReady: () => {
                resolve()
              },
              onStateChange: (event) => {
                this.handleStateChange(event.data)
              },
              onError: (event) => {
                this.handleError(event.data)
              },
            },
          })
        } catch (err) {
          reject(err)
        }
      }

      if (window.YT && window.YT.Player) {
        initYTPlayer()
      } else {
        const previousReady = window.onYouTubeIframeAPIReady
        window.onYouTubeIframeAPIReady = () => {
          if (typeof previousReady === 'function') previousReady()
          initYTPlayer()
        }

        if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
          const tag = document.createElement('script')
          tag.src = 'https://www.youtube.com/iframe_api'
          tag.onerror = () => reject(new Error('Failed to load YouTube IFrame API script'))
          document.head.appendChild(tag)
        }
      }
    })

    return this.readyPromise
  }

  private handleStateChange(state: YTPlayerState): void {
    if (this.isDestroyed) return

    switch (state) {
      case 1: // PLAYING
        this.extractMetadata()
        this.events?.onStateChange('playing')
        this.startPolling()
        break
      case 2: // PAUSED
        this.stopPolling()
        this.events?.onStateChange('paused')
        break
      case 3: // BUFFERING
        this.extractMetadata()
        this.events?.onStateChange('loading')
        break
      case 0: // ENDED
        this.stopPolling()
        // STRICT RULE: ended event is the ONLY trigger for track completion
        this.events?.onEnded()
        break
      case -1: // UNSTARTED
      case 5: // CUED
        this.extractMetadata()
        this.stopPolling()
        break
    }
  }

  private extractMetadata(): void {
    if (this.isDestroyed || !this.player) return
    try {
      const data = (this.player as unknown as {
        getVideoData?: () => { title?: string; author?: string; video_id?: string }
      })?.getVideoData?.()
      if (data?.title) {
        const meta = {
          title: data.title,
          author: data.author || 'YouTube Stream',
          videoId: data.video_id || this.currentTrack?.youtubeVideoId,
        }
        this.events?.onMetadata?.(meta)

        // Only update currentTrack and queue if videoId strictly matches
        if (
          this.currentTrack &&
          (!meta.videoId || this.currentTrack.youtubeVideoId === meta.videoId)
        ) {
          const trackId = this.currentTrack.id
          usePlayerStore
            .getState()
            .updateTrackMeta(trackId, { title: meta.title, artist: meta.author })
          useQueueStore
            .getState()
            .updateTrackMeta(trackId, { title: meta.title, artist: meta.author })
        }
      }
    } catch {
      // Ignore transient errors
    }
  }

  private startPolling(): void {
    this.stopPolling()
    this.pollInterval = window.setInterval(() => {
      if (!this.player || !this.events || this.isDestroyed) return
      try {
        const time = this.player.getCurrentTime()
        // Duration directly from player.getDuration() as required by SPEC
        const duration = this.player.getDuration()
        // STRICT RULE: time polling ONLY emits values for store/UI sync.
        // It NEVER compares currentTime against duration and NEVER advances track!
        this.events.onTimeUpdate(time, duration)
      } catch {
        // Suppress transient call errors during player load transitions
      }
    }, 250)
  }

  private stopPolling(): void {
    if (this.pollInterval !== null) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
  }

  private handleError(code: number): void {
    this.stopPolling()
    let message: string
    switch (code) {
      case 2:
        message = 'Invalid YouTube video ID.'
        break
      case 5:
        message = 'HTML5 player error or content cannot be played in HTML5.'
        break
      case 100:
        message = 'YouTube video not found, private, or removed.'
        break
      case 101:
      case 150:
        message = 'Playback restricted by video owner (embedded playback disallowed).'
        break
      default:
        message = `YouTube playback error (code: ${code})`
        break
    }
    this.events?.onError(message)
  }

  async load(track: Track, startSeconds = 0): Promise<void> {
    this.isDestroyed = false
    await this.ensurePlayer()

    if (!track.youtubeVideoId) {
      throw new Error('YouTubeAdapter: No youtubeVideoId provided on track')
    }

    if (!this.player) {
      throw new Error('YouTubeAdapter: Player instance could not be initialized')
    }

    this.currentTrack = track
    this.stopPolling()

    // STRICT RULE: Reuse existing singleton player and iframe; never recreate or destroy iframe
    try {
      this.player.loadVideoById(track.youtubeVideoId, startSeconds || 0)
      this.extractMetadata()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      throw new Error(`Failed to load YouTube video: ${msg}`)
    }
  }

  async play(): Promise<void> {
    if (this.isDestroyed || !this.player) return
    try {
      this.player.playVideo()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const errorText = `Autoplay blocked: ${msg}`
      this.events?.onError(errorText)
      throw new Error(errorText)
    }
  }

  pause(): void {
    this.stopPolling()
    if (this.player && typeof this.player.pauseVideo === 'function') {
      try {
        this.player.pauseVideo()
      } catch {
        // Ignore error if player is uninitialized
      }
    }
  }

  seek(seconds: number): void {
    if (this.player && typeof this.player.seekTo === 'function' && isFinite(seconds) && seconds >= 0) {
      try {
        this.player.seekTo(seconds, true)
      } catch {
        // Ignore seek error during transition
      }
    }
  }

  setVolume(volume: number): void {
    if (this.player && typeof this.player.setVolume === 'function') {
      try {
        // YouTube API uses 0 - 100 scale
        const ytVolume = Math.round(Math.max(0, Math.min(1, volume)) * 100)
        this.player.setVolume(ytVolume)
      } catch {
        // Ignore volume error
      }
    }
  }

  destroy(): void {
    this.isDestroyed = true
    this.stopPolling()
    // STRICT RULE: Player is never destroyed/unmounted while app is running.
    // We only stop video, clear polling, and detach events.
    if (this.player && typeof this.player.stopVideo === 'function') {
      try {
        this.player.stopVideo()
      } catch {
        // Ignore stopVideo error
      }
    }
    this.events = null
  }
}
