/**
 * Phase 6b crossfade (SPEC A10, REG-06): decides whether the end of the current song fades into the next one.
 * Only local → local. YouTube never crossfades (its adapter has no crossfadeTo, and this plan refuses it too).
 */
import type { Track } from '../../types'
import type { RepeatMode } from '../../stores/queueStore'
import { useQueueStore } from '../../stores/queueStore'
import { useSleepStore } from '../../stores/sleepStore'
import { isOnline } from '../network/onlineStatus'

/** Settings choices in seconds; 0 = off (the default). */
export const CROSSFADE_CHOICES = [0, 3, 6, 9, 12] as const

let volumeWorks: boolean | null = null

/** iPhone/iPad Safari ignore `audio.volume` (it always reads 1): no fade is possible, songs would just overlap. */
export function canFadeVolume(): boolean {
  if (volumeWorks !== null) return volumeWorks
  try {
    const probe = new Audio()
    probe.volume = 0.5
    volumeWorks = Math.abs(probe.volume - 0.5) < 0.01
  } catch {
    volumeWorks = false
  }
  return volumeWorks
}

/** Tests only. */
export function __setVolumeCheck(value: boolean | null): void {
  volumeWorks = value
}

interface QueueView {
  queue: Track[]
  currentIndex: number
  repeatMode: RepeatMode
  shuffle: boolean
}

/**
 * The track queueStore.next() would start on a natural end, without its side effects.
 * Null when there is none, on repeat-one, or when it cannot be known ahead (a new shuffle cycle is random).
 */
export function peekNaturalNext(q: QueueView, online: boolean): Track | null {
  const { queue, currentIndex, repeatMode, shuffle } = q
  if (repeatMode === 'one') return null
  if (!online) {
    for (let i = currentIndex + 1; i < queue.length; i++) if (queue[i]?.sourceType === 'local') return queue[i] ?? null
    if (repeatMode === 'all') for (let i = 0; i <= currentIndex; i++) if (queue[i]?.sourceType === 'local') return queue[i] ?? null
    return null
  }
  if (currentIndex + 1 < queue.length) return queue[currentIndex + 1] ?? null
  if (repeatMode === 'all' && queue.length > 0 && !shuffle) return queue[0] ?? null
  return null
}

/** The next track and fade length, or null for a normal hard cut at the real end. */
export function planCrossfade(seconds: number, remaining: number, duration: number): { trackId: string; seconds: number } | null {
  if (seconds <= 0 || duration < seconds * 2) return null // short clips play out in full
  if (!canFadeVolume()) return null
  if (useSleepStore.getState().option === 'end_of_track') return null // the sleep timer stops at the real end
  const q = useQueueStore.getState()
  const current = q.currentIndex >= 0 ? q.queue[q.currentIndex] : undefined
  if (current?.sourceType !== 'local') return null
  const next = peekNaturalNext(q, isOnline())
  if (!next || next.sourceType !== 'local' || next.id === current.id) return null
  return { trackId: next.id, seconds: Math.max(1, Math.min(seconds, remaining)) }
}
