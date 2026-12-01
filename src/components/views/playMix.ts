import type { Track } from '../../types'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'

/** Home mixes: the whole mix becomes the queue and the song at `index` plays. */
export function playMix(tracks: Track[], index: number): void {
  const track = tracks[index]
  if (!track) return
  useQueueStore.getState().setQueue(tracks, index)
  void usePlayerStore.getState().playTrack(track)
}
