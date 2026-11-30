import type { Track, AudioSourceType } from '../types'
import type { PlaybackAdapter, PlaybackAdapterEvents } from './types'

export class LocalAudioAdapter implements PlaybackAdapter {
  readonly sourceType: AudioSourceType = 'local'
  private audio: HTMLAudioElement
  private events: PlaybackAdapterEvents | null = null
  private activeObjectUrl: string | null = null
  private isDestroyed = false

  constructor() {
    this.audio = new Audio()
    this.audio.preload = 'auto'
    this.attachListeners()
  }

  /** Phase 8 Live FFT (user-approved 2026-11-30): read-only access to the element for an AnalyserNode. */
  getMediaElement(): HTMLAudioElement {
    return this.audio
  }

  setEventListeners(events: PlaybackAdapterEvents | null): void {
    this.events = events
  }

  private attachListeners(): void {
    this.audio.addEventListener('play', this.handlePlay)
    this.audio.addEventListener('pause', this.handlePause)
    this.audio.addEventListener('waiting', this.handleWaiting)
    this.audio.addEventListener('playing', this.handlePlaying)
    this.audio.addEventListener('timeupdate', this.handleTimeUpdate)
    this.audio.addEventListener('ended', this.handleEnded)
    this.audio.addEventListener('error', this.handleError)
  }

  private removeListeners(): void {
    this.audio.removeEventListener('play', this.handlePlay)
    this.audio.removeEventListener('pause', this.handlePause)
    this.audio.removeEventListener('waiting', this.handleWaiting)
    this.audio.removeEventListener('playing', this.handlePlaying)
    this.audio.removeEventListener('timeupdate', this.handleTimeUpdate)
    this.audio.removeEventListener('ended', this.handleEnded)
    this.audio.removeEventListener('error', this.handleError)
  }

  private handlePlay = (): void => {
    if (!this.isDestroyed) {
      this.events?.onStateChange('playing')
    }
  }

  private handlePause = (): void => {
    if (!this.isDestroyed && !this.audio.ended && this.audio.currentTime > 0) {
      this.events?.onStateChange('paused')
    }
  }

  private handleWaiting = (): void => {
    if (!this.isDestroyed) {
      this.events?.onStateChange('loading')
    }
  }

  private handlePlaying = (): void => {
    if (!this.isDestroyed) {
      this.events?.onStateChange('playing')
    }
  }

  private handleTimeUpdate = (): void => {
    if (!this.isDestroyed) {
      // STRICT RULE: timeupdate ONLY communicates elapsed time and duration to the events listener.
      // It NEVER evaluates completion or attempts to advance the track.
      const current = this.audio.currentTime
      const duration = this.audio.duration || 0
      this.events?.onTimeUpdate(current, duration)
    }
  }

  private handleEnded = (): void => {
    if (!this.isDestroyed) {
      this.events?.onEnded()
    }
  }

  private handleError = (): void => {
    if (this.isDestroyed) return
    const mediaErr = this.audio.error
    let message = 'Local audio playback error'
    if (mediaErr) {
      switch (mediaErr.code) {
        case 1:
          message = 'Audio playback aborted by user.'
          break
        case 2:
          message = 'Network error while loading audio.'
          break
        case 3:
          message = 'Audio decoding failed (unsupported or corrupted file).'
          break
        case 4:
          message = 'Audio format not supported by browser.'
          break
        default:
          message = `Audio playback error (code: ${mediaErr.code})`
          break
      }
    }
    this.events?.onError(message)
  }

  private cleanupUrl(): void {
    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl)
      } catch {
        // Safe fallback in non-browser/mock test environments
      }
      this.activeObjectUrl = null
    }
  }

  async load(track: Track, startSeconds = 0): Promise<void> {
    this.isDestroyed = false
    this.cleanupUrl()

    if (track.localFile) {
      this.activeObjectUrl = URL.createObjectURL(track.localFile)
      this.audio.src = this.activeObjectUrl
    } else if (track.sourceUrl) {
      this.audio.src = track.sourceUrl
    } else {
      throw new Error('Local audio file expired on refresh. Please re-select the file from Library.')
    }

    this.audio.load()

    return new Promise<void>((resolve, reject) => {
      const onCanPlay = () => {
        cleanup()
        if (startSeconds > 0 && isFinite(startSeconds)) {
          try {
            this.audio.currentTime = startSeconds
          } catch {
            // Ignore seek error during initial load
          }
        }
        resolve()
      }
      const onError = () => {
        cleanup()
        const err = this.audio.error
        reject(new Error(err ? `Audio load error (${err.code})` : 'Failed to load audio'))
      }
      const cleanup = () => {
        this.audio.removeEventListener('canplay', onCanPlay)
        this.audio.removeEventListener('loadedmetadata', onCanPlay)
        this.audio.removeEventListener('error', onError)
      }

      // If already ready
      if (this.audio.readyState >= 2) {
        resolve()
        return
      }

      this.audio.addEventListener('canplay', onCanPlay, { once: true })
      this.audio.addEventListener('loadedmetadata', onCanPlay, { once: true })
      this.audio.addEventListener('error', onError, { once: true })
    })
  }

  async play(): Promise<void> {
    if (this.isDestroyed) return
    try {
      await this.audio.play()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const errorText = `Autoplay blocked: ${msg}`
      this.events?.onError(errorText)
      throw new Error(errorText)
    }
  }

  pause(): void {
    this.audio.pause()
  }

  seek(seconds: number): void {
    if (isFinite(seconds) && seconds >= 0) {
      this.audio.currentTime = seconds
    }
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume))
  }

  destroy(): void {
    this.isDestroyed = true
    this.pause()
    this.cleanupUrl()
    this.audio.src = ''
    this.removeListeners()
    this.events = null
  }
}

