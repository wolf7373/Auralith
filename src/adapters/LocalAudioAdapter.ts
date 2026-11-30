import type { Track, AudioSourceType } from '../types'
import type { PlaybackAdapter, PlaybackAdapterEvents } from './types'

/** Phase 6b: in this last stretch of a song the adapter reports "near end"; the manager decides whether to crossfade. */
export const NEAR_END_WINDOW = 12
const FADE_TICK_MS = 50
const MIN_FADE_MS = 300

interface Fade {
  /** The outgoing song: no listeners, fading to silence, then released. */
  from: HTMLAudioElement
  start: number
  ms: number
  timer: ReturnType<typeof setInterval> | null
}

function makeElement(): HTMLAudioElement {
  const el = new Audio()
  el.preload = 'auto'
  return el
}

export class LocalAudioAdapter implements PlaybackAdapter {
  readonly sourceType: AudioSourceType = 'local'
  private audio: HTMLAudioElement
  /** Phase 6b crossfade (user-approved 2026-11-30): a second element; the two take turns (ping-pong). */
  private standby: HTMLAudioElement
  private events: PlaybackAdapterEvents | null = null
  private urls = new Map<HTMLAudioElement, string>()
  private isDestroyed = false
  private volume = 1
  private fade: Fade | null = null
  private fadeSeq = 0

  constructor() {
    this.audio = makeElement()
    this.standby = makeElement()
    this.attachListeners(this.audio)
  }

  /** Phase 8 Live FFT (user-approved 2026-11-30): read-only access to the element for an AnalyserNode. */
  getMediaElement(): HTMLAudioElement {
    return this.audio
  }

  /** Phase 6b: both elements (the playing one first), so Live FFT can wire each of them once. */
  getMediaElements(): HTMLAudioElement[] {
    return [this.audio, this.standby]
  }

  setEventListeners(events: PlaybackAdapterEvents | null): void {
    this.events = events
  }

  private attachListeners(el: HTMLAudioElement): void {
    el.addEventListener('play', this.handlePlay)
    el.addEventListener('pause', this.handlePause)
    el.addEventListener('waiting', this.handleWaiting)
    el.addEventListener('playing', this.handlePlaying)
    el.addEventListener('timeupdate', this.handleTimeUpdate)
    el.addEventListener('timeupdate', this.handleNearEnd)
    el.addEventListener('ended', this.handleEnded)
    el.addEventListener('error', this.handleError)
  }

  private removeListeners(el: HTMLAudioElement): void {
    el.removeEventListener('play', this.handlePlay)
    el.removeEventListener('pause', this.handlePause)
    el.removeEventListener('waiting', this.handleWaiting)
    el.removeEventListener('playing', this.handlePlaying)
    el.removeEventListener('timeupdate', this.handleTimeUpdate)
    el.removeEventListener('timeupdate', this.handleNearEnd)
    el.removeEventListener('ended', this.handleEnded)
    el.removeEventListener('error', this.handleError)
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

  /** Phase 6b: a separate report for the last NEAR_END_WINDOW seconds. It advances nothing itself. */
  private handleNearEnd = (): void => {
    if (this.isDestroyed || this.fade || this.audio.paused) return // a seek while paused must not start the next song
    const duration = this.audio.duration
    if (!isFinite(duration) || duration <= 0) return
    const remaining = duration - this.audio.currentTime
    if (remaining > 0 && remaining <= NEAR_END_WINDOW) this.events?.onNearEnd?.(remaining, duration)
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

  private releaseUrl(el: HTMLAudioElement): void {
    const url = this.urls.get(el)
    if (!url) return
    try {
      URL.revokeObjectURL(url)
    } catch {
      // Safe fallback in non-browser/mock test environments
    }
    this.urls.delete(el)
  }

  private setSource(el: HTMLAudioElement, track: Track): void {
    this.releaseUrl(el)
    if (track.localFile) {
      const url = URL.createObjectURL(track.localFile)
      this.urls.set(el, url)
      el.src = url
    } else if (track.sourceUrl) {
      el.src = track.sourceUrl
    } else {
      throw new Error('Local audio file expired on refresh. Please re-select the file from Library.')
    }
    el.load()
  }

  private waitReady(el: HTMLAudioElement, startSeconds: number): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const onCanPlay = () => {
        cleanup()
        if (startSeconds > 0 && isFinite(startSeconds)) {
          try {
            el.currentTime = startSeconds
          } catch {
            // Ignore seek error during initial load
          }
        }
        resolve()
      }
      const onError = () => {
        cleanup()
        const err = el.error
        reject(new Error(err ? `Audio load error (${err.code})` : 'Failed to load audio'))
      }
      const cleanup = () => {
        el.removeEventListener('canplay', onCanPlay)
        el.removeEventListener('loadedmetadata', onCanPlay)
        el.removeEventListener('error', onError)
      }

      // If already ready
      if (el.readyState >= 2) {
        resolve()
        return
      }

      el.addEventListener('canplay', onCanPlay, { once: true })
      el.addEventListener('loadedmetadata', onCanPlay, { once: true })
      el.addEventListener('error', onError, { once: true })
    })
  }

  async load(track: Track, startSeconds = 0): Promise<void> {
    this.isDestroyed = false
    this.stopFade()
    this.setSource(this.audio, track)
    return this.waitReady(this.audio, startSeconds)
  }

  /**
   * Phase 6b: starts `track` on the standby element at volume 0 and fades the current song out (equal power).
   * The outgoing element loses its listeners first, so its time, pause and "ended" never reach the new track.
   */
  async crossfadeTo(track: Track, seconds: number, volume: number): Promise<void> {
    this.isDestroyed = false
    this.stopFade()
    this.volume = Math.max(0, Math.min(1, volume))
    const seq = this.fadeSeq
    const from = this.audio
    const to = this.standby
    this.removeListeners(from)
    this.audio = to
    this.standby = from
    this.attachListeners(to)
    this.fade = { from, start: 0, ms: 0, timer: null }
    to.volume = 0
    try {
      this.setSource(to, track)
      await this.waitReady(to, 0)
    } catch (err) {
      if (seq === this.fadeSeq) this.stopFade() // the new song failed to load: the old one stops too, like a normal failed load
      throw err
    }
    if (seq !== this.fadeSeq || this.isDestroyed) return // a newer load, pause or destroy took over
    try {
      await to.play()
    } catch {
      if (seq !== this.fadeSeq) return
      return this.switchOnFirstElement(from, to, track)
    }
    if (seq !== this.fadeSeq || !this.fade) return // a seek already ended the old song: the new one is at full volume
    const left = from.duration - from.currentTime
    if (from.paused || !(left > 0)) {
      this.stopFade(false) // the old song is already over: no slow fade-in from silence
      return
    }
    this.fade.ms = Math.max(MIN_FADE_MS, Math.min(seconds, left) * 1000)
    this.fade.start = Date.now()
    this.fade.timer = setInterval(this.tickFade, FADE_TICK_MS)
    this.tickFade()
  }

  /**
   * WebKit can unlock audio per element, so the never-tapped second element may be refused. Then the next song
   * switches normally on the element that already played (the old song stops a few seconds early instead of a fade).
   */
  private async switchOnFirstElement(from: HTMLAudioElement, to: HTMLAudioElement, track: Track): Promise<void> {
    console.warn('[crossfade] second audio element refused to play, switching without a fade')
    this.removeListeners(to)
    this.releaseUrl(to)
    to.removeAttribute('src')
    this.fade = null
    this.audio = from
    this.standby = to
    this.attachListeners(from)
    await this.load(track)
    this.audio.volume = this.volume
    await this.play()
  }

  /** Time-based, so throttled timers in a hidden tab still finish the fade on time (in coarser steps). */
  private tickFade = (): void => {
    const fade = this.fade
    if (!fade || fade.timer === null) return
    const p = Math.min(1, (Date.now() - fade.start) / fade.ms)
    this.audio.volume = this.volume * Math.sin((p * Math.PI) / 2)
    fade.from.volume = this.volume * Math.cos((p * Math.PI) / 2)
    if (p >= 1) this.stopFade(false)
  }

  /**
   * Ends any crossfade at once: the outgoing song stops and is released, the current one gets its full volume.
   * `cancelStart` false (seek, fade done): a next song still loading keeps its start.
   */
  private stopFade(cancelStart = true): void {
    if (cancelStart) this.fadeSeq += 1
    const fade = this.fade
    if (!fade) return
    if (fade.timer !== null) clearInterval(fade.timer)
    this.fade = null
    fade.from.pause()
    this.releaseUrl(fade.from)
    fade.from.removeAttribute('src')
    try {
      fade.from.load() // frees the decoder of the finished song
    } catch {
      // mock environments
    }
    this.audio.volume = this.volume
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
    this.stopFade() // a paused crossfade would leave the old song's tail playing on its own
    this.audio.pause()
  }

  seek(seconds: number): void {
    if (isFinite(seconds) && seconds >= 0) {
      this.stopFade(false)
      this.audio.currentTime = seconds
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume))
    if (!this.fade) this.audio.volume = this.volume // during a fade the next tick applies it to both songs
  }

  destroy(): void {
    this.isDestroyed = true
    this.pause()
    this.releaseUrl(this.audio)
    this.releaseUrl(this.standby)
    this.audio.src = ''
    this.removeListeners(this.audio)
    this.events = null
  }
}
