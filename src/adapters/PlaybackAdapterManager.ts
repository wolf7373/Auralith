import type { Track, AudioSourceType } from '../types'
import { adapterRegistry, type PlaybackAdapter } from './types'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'
import { useSettingsStore } from '../stores/settingsStore'
import { planCrossfade } from '../services/playback/crossfadePlan'

/** Phase 6b: the queue's playTrack for the planned song must arrive within this time to be crossfaded. */
const CROSSFADE_HANDOFF_MS = 5000

export class PlaybackAdapterManager {
  private activeAdapter: PlaybackAdapter | null = null
  private activeSourceType: AudioSourceType | null = null
  private currentGeneration = 0
  private volume = 1
  private isMuted = false
  /** Phase 6b crossfade (user-approved 2026-11-30): the planned next song, consumed by playTrack. */
  private pendingCrossfade: { trackId: string; seconds: number; at: number } | null = null
  /** Generation whose near end was already decided (one decision per song). */
  private nearEndDecidedFor = -1
  /** Generation that already advanced the queue early for a crossfade: its own "ended" must not advance again. */
  private advancedEarlyFor = -1

  getActiveAdapter(): PlaybackAdapter | null {
    return this.activeAdapter
  }

  getCurrentGeneration(): number {
    return this.currentGeneration
  }

  async playTrack(track: Track, startSeconds?: number): Promise<void> {
    // Increment generation token so all pending callbacks from prior tracks/adapters are invalidated
    this.currentGeneration += 1
    const token = this.currentGeneration
    const prevSourceType = this.activeSourceType
    const crossfadeSeconds = this.takeCrossfade(track)

    // If source type is changing or active adapter exists, cleanly stop and detach old adapter first
    if (this.activeAdapter) {
      if (this.activeSourceType !== track.sourceType) {
        this.activeAdapter.setEventListeners(null)
        this.activeAdapter.pause()
        this.activeAdapter = null
        this.activeSourceType = null
      }
    }

    const adapter = adapterRegistry.get(track.sourceType)
    if (!adapter) {
      const errorMsg = `No adapter registered for source type: ${track.sourceType}`
      usePlayerStore.getState().setStatus('error')
      usePlayerStore.getState().setErrorMessage(errorMsg)
      return
    }

    this.activeAdapter = adapter
    this.activeSourceType = track.sourceType

    // Wire up events guarded by generation token
    adapter.setEventListeners({
      onStateChange: (state) => {
        if (this.currentGeneration !== token || this.advancedEarlyFor === token) return
        usePlayerStore.getState().setStatus(state)
        usePlayerStore.getState().setIsPlaying(state === 'playing')
      },
      onTimeUpdate: (currentTime, duration) => {
        // after an early advance the store already shows the next song: the old one's time must not land on it
        if (this.currentGeneration !== token || this.advancedEarlyFor === token) return
        // CRITICAL ARCHITECTURE RULE: currentTime update ONLY updates the store!
        // It NEVER compares currentTime with duration and NEVER triggers track advance.
        const store = usePlayerStore.getState()
        store.setCurrentTime(currentTime)
        if (duration > 0 && store.duration !== duration) {
          store.setDuration(duration)
        }
      },
      onEnded: () => {
        if (this.currentGeneration !== token) return
        if (this.advancedEarlyFor === token) return // the crossfade already started the next song
        usePlayerStore.getState().setStatus('ended')
        usePlayerStore.getState().setIsPlaying(false)
        // Advance queue to next track on ended event
        this.handleTrackEnded()
      },
      onError: (err) => {
        if (this.currentGeneration !== token || this.advancedEarlyFor === token) return
        const msg = typeof err === 'string' ? err : err.message
        usePlayerStore.getState().setStatus('error')
        usePlayerStore.getState().setErrorMessage(msg)
      },
      onNearEnd: (remaining, duration) => {
        if (this.currentGeneration !== token || this.nearEndDecidedFor === token) return
        const seconds = useSettingsStore.getState().crossfadeSeconds
        if (!seconds || remaining > seconds) return
        this.nearEndDecidedFor = token
        const plan = planCrossfade(seconds, remaining, duration)
        if (!plan) return // hard cut at the real end, as before
        this.pendingCrossfade = { ...plan, at: Date.now() }
        this.advancedEarlyFor = token
        this.handleTrackEnded()
      },
    })

    try {
      usePlayerStore.getState().setCurrentTrack(track)
      usePlayerStore.getState().setStatus('loading')
      usePlayerStore.getState().setErrorMessage(null)
      usePlayerStore.getState().setCurrentTime(startSeconds || 0)

      if (crossfadeSeconds > 0 && prevSourceType === 'local' && track.sourceType === 'local' && adapter.crossfadeTo) {
        // mute/volume changes during its load reach the adapter through setVolume, which the fade follows
        await adapter.crossfadeTo(track, crossfadeSeconds, this.isMuted ? 0 : this.volume)
      } else {
        await adapter.load(track, startSeconds)

        if (this.currentGeneration !== token) {
          adapter.pause()
          return
        }

        const effectiveVolume = this.isMuted ? 0 : this.volume // read after the load: mute during it must stick
        adapter.setVolume(effectiveVolume)
        await adapter.play()
      }

      if (this.currentGeneration !== token) {
        adapter.pause()
        return
      }
    } catch (err) {
      if (this.currentGeneration !== token) return
      const msg = err instanceof Error ? err.message : String(err)
      usePlayerStore.getState().setStatus('error')
      usePlayerStore.getState().setErrorMessage(msg)
    }
  }

  async play(): Promise<void> {
    if (this.activeAdapter) {
      try {
        await this.activeAdapter.play()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        usePlayerStore.getState().setStatus('error')
        usePlayerStore.getState().setErrorMessage(msg)
      }
    }
  }

  pause(): void {
    if (this.activeAdapter) {
      this.activeAdapter.pause()
    }
  }

  seek(seconds: number): void {
    if (this.activeAdapter && isFinite(seconds) && seconds >= 0) {
      this.activeAdapter.seek(seconds)
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume))
    if (this.activeAdapter && !this.isMuted) {
      this.activeAdapter.setVolume(this.volume)
    }
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted
    if (this.activeAdapter) {
      this.activeAdapter.setVolume(this.isMuted ? 0 : this.volume)
    }
  }

  /** Phase 6b: the fade length when `track` is the song the near-end plan queued (else 0 = normal start). */
  private takeCrossfade(track: Track): number {
    const p = this.pendingCrossfade
    this.pendingCrossfade = null
    if (!p || p.trackId !== track.id || Date.now() - p.at > CROSSFADE_HANDOFF_MS) return 0
    return p.seconds
  }

  handleTrackEnded(): void {
    const nextTrack = useQueueStore.getState().next()
    if (nextTrack) {
      void this.playTrack(nextTrack)
    }
  }

  destroy(): void {
    this.currentGeneration += 1
    if (this.activeAdapter) {
      this.activeAdapter.setEventListeners(null)
      this.activeAdapter.pause()
      this.activeAdapter = null
      this.activeSourceType = null
    }
  }

  resetForTesting(): void {
    this.destroy()
    this.pendingCrossfade = null
    this.volume = 1
    this.isMuted = false
  }
}

export const playbackManager = new PlaybackAdapterManager()

