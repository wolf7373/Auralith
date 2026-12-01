import { useEffect } from 'react'
import type { Track } from '../types'
import { usePlayerStore, type PlayerState } from '../stores/playerStore'
import { classifyListen, recordListen } from '../services/reco/listenSignals'

/** Position jumps bigger than the time that passed (plus this slack, in seconds) are seeks, not listening. */
const SLACK_SEC = 1.5

/**
 * Records how each song was heard (streamed / partly / skipped) when the next one starts.
 * Not counted: a song that never started playing, or one that failed (an error skip is the app's, not the user's).
 * Listened time adds up only real playback: a seek forward or a restored position is not "heard".
 * Closing the app mid-song records it only if it already counts as streamed (closing is not a skip).
 */
export function useListenSignals(): void {
  useEffect(() => {
    const initial = usePlayerStore.getState()
    let tracked: Track | null = initial.currentTrack
    let started = initial.status === 'playing'
    let ended = false
    let failed = false
    let recorded = false
    let listened = 0
    let lastTime = initial.currentTime
    let lastAt = Date.now()

    const reset = (track: Track | null, state: PlayerState) => {
      tracked = track
      started = false
      ended = false
      failed = false
      recorded = false
      listened = 0
      lastTime = state.currentTime
      lastAt = Date.now()
    }

    const flush = (onlyIfStreamed = false) => {
      if (!tracked || !started || failed || recorded) return
      const duration = usePlayerStore.getState().duration || tracked.duration || 0
      const outcome = classifyListen(listened, duration, ended)
      if (onlyIfStreamed && outcome !== 'stream') return
      recorded = true
      recordListen({ id: tracked.id, artist: tracked.artist, outcome, at: Date.now() })
    }

    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      if (state.currentTrack?.id !== tracked?.id) {
        flush()
        reset(state.currentTrack, state)
        // The player sets the new song before its status, so a status left over from the old song ('ended',
        // 'playing') is not this song's. A status set together with the song is.
        if (state.status === prev.status) return
      }
      if (!tracked) return
      if (state.status === 'error') failed = true
      // Repeat one (or Play again on the same song): a new listen of the same song.
      if (ended && state.status === 'playing' && prev.status !== 'playing') {
        flush()
        reset(tracked, state)
      }
      if (state.status === 'playing') {
        started = true
        failed = false // it recovered (e.g. another source) and plays
      }
      if (state.status === 'ended' && prev.status !== 'ended') ended = true
      if (state.currentTime !== lastTime || state.status !== prev.status) {
        // Only time spent playing can be listened; a jump while paused or loading is a seek.
        const now = Date.now()
        const allowed = (prev.status === 'playing' ? (now - lastAt) / 1000 : 0) + SLACK_SEC
        const delta = state.currentTime - lastTime
        if (started && delta > 0 && delta <= allowed) listened += delta
        lastTime = state.currentTime
        lastAt = now
      }
    })
    const onPageHide = () => flush(true)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      unsubscribe()
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])
}
