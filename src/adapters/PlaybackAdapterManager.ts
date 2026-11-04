import type { Track, AudioSourceType } from '../types'
import { adapterRegistry, type PlaybackAdapter } from './types'
import { usePlayerStore } from '../stores/playerStore'
import { useQueueStore } from '../stores/queueStore'

export class PlaybackAdapterManager {
  private activeAdapter: PlaybackAdapter | null = null
  private activeSourceType: AudioSourceType | null = null
  private currentGeneration = 0
  private volume = 1
  private isMuted = false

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
        if (this.currentGeneration !== token) return
        usePlayerStore.getState().setStatus(state)
        usePlayerStore.getState().setIsPlaying(state === 'playing')
      },
      onTimeUpdate: (currentTime, duration) => {
        if (this.currentGeneration !== token) return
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
        usePlayerStore.getState().setStatus('ended')
        usePlayerStore.getState().setIsPlaying(false)
        // Advance queue to next track on ended event
        this.handleTrackEnded()
      },
      onError: (err) => {
        if (this.currentGeneration !== token) return
        const msg = typeof err === 'string' ? err : err.message
        usePlayerStore.getState().setStatus('error')
        usePlayerStore.getState().setErrorMessage(msg)
      },
    })

    try {
      usePlayerStore.getState().setCurrentTrack(track)
      usePlayerStore.getState().setStatus('loading')
      usePlayerStore.getState().setErrorMessage(null)
      usePlayerStore.getState().setCurrentTime(startSeconds || 0)

      await adapter.load(track, startSeconds)

      if (this.currentGeneration !== token) {
        adapter.pause()
        return
      }

      const effectiveVolume = this.isMuted ? 0 : this.volume
      adapter.setVolume(effectiveVolume)
      await adapter.play()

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
    this.volume = 1
    this.isMuted = false
  }
}

export const playbackManager = new PlaybackAdapterManager()

