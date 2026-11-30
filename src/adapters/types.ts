import type { Track, AudioSourceType } from '../types'

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'

export interface PlaybackAdapterEvents {
  onStateChange: (state: PlaybackState) => void
  onTimeUpdate: (currentTime: number, duration: number) => void
  onEnded: () => void
  onError: (error: Error | string) => void
  onMetadata?: (meta: { title: string; author: string; videoId?: string }) => void
  /** Phase 6b (local audio only): time left in the last stretch of the song. Reports only; never advances by itself. */
  onNearEnd?: (remaining: number, duration: number) => void
}

export interface PlaybackAdapter {
  readonly sourceType: AudioSourceType
  load(track: Track, startSeconds?: number): Promise<void>
  play(): Promise<void>
  pause(): void
  seek(seconds: number): void
  setVolume(volume: number): void
  destroy(): void
  setEventListeners(events: PlaybackAdapterEvents | null): void
  getAudioData?(): Uint8Array | Float32Array
  /** Phase 6b: start `track` while the current song fades out. Only the local adapter has it (YouTube: REG-06). */
  crossfadeTo?(track: Track, seconds: number, volume: number): Promise<void>
}

export type AdapterFactory = () => PlaybackAdapter

export interface AdapterRegistry {
  register(sourceType: AudioSourceType, factory: AdapterFactory): void
  get(sourceType: AudioSourceType): PlaybackAdapter | null
  has(sourceType: AudioSourceType): boolean
  clear(): void
}

class PlaybackAdapterRegistryImpl implements AdapterRegistry {
  private factories = new Map<AudioSourceType, AdapterFactory>()
  private instances = new Map<AudioSourceType, PlaybackAdapter>()

  register(sourceType: AudioSourceType, factory: AdapterFactory): void {
    this.factories.set(sourceType, factory)
    // Clear cached instance if re-registered
    const existing = this.instances.get(sourceType)
    if (existing) {
      existing.destroy()
      this.instances.delete(sourceType)
    }
  }

  get(sourceType: AudioSourceType): PlaybackAdapter | null {
    if (!this.instances.has(sourceType)) {
      const factory = this.factories.get(sourceType)
      if (!factory) return null
      this.instances.set(sourceType, factory())
    }
    return this.instances.get(sourceType) || null
  }

  has(sourceType: AudioSourceType): boolean {
    return this.factories.has(sourceType)
  }

  clear(): void {
    for (const adapter of this.instances.values()) {
      adapter.destroy()
    }
    this.instances.clear()
    this.factories.clear()
  }
}

export const adapterRegistry: AdapterRegistry = new PlaybackAdapterRegistryImpl()

