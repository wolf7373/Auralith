import { useCallback, useEffect, useRef, useState } from 'react'
import type { Track } from '../types'
import { isOnline } from '../services/network/onlineStatus'
import { buildMoodMix, MOODS, type MoodId } from '../services/reco/moodMix'

export type MoodMixStatus = 'idle' | 'loading' | 'ready' | 'error' | 'offline'

interface MoodState {
  mood: MoodId | null
  status: MoodMixStatus
  tracks: Track[]
}

/** A built mood mix is reused for an hour (memory only; nothing is stored). */
export const MOOD_CACHE_MS = 60 * 60 * 1000
const cache = new Map<MoodId, { at: number; tracks: Track[] }>()
const building = new Map<MoodId, Promise<Track[]>>()

function load(id: MoodId): Promise<Track[]> {
  let p = building.get(id)
  if (!p) {
    p = buildMoodMix(id)
      .then((tracks) => {
        if (tracks.length > 0) cache.set(id, { at: Date.now(), tracks })
        return tracks
      })
      .finally(() => building.delete(id))
    building.set(id, p)
  }
  return p
}

/** Tests: forget built mixes. */
export function clearMoodMixCache(): void {
  cache.clear()
  building.clear()
}

const IDLE: MoodState = { mood: null, status: 'idle', tracks: [] }

/**
 * Home mood chips: nothing is fetched until a mood is picked. Picking the selected mood again closes it.
 * A late answer for a mood that is no longer selected is dropped.
 */
export function useMoodMix(): {
  mood: MoodId | null
  status: MoodMixStatus
  tracks: Track[]
  select: (id: MoodId) => void
  retry: () => void
} {
  const [state, setState] = useState<MoodState>(IDLE)
  const asked = useRef(0)

  const open = useCallback((id: MoodId, fresh: boolean) => {
    const req = ++asked.current
    const hit = cache.get(id)
    if (!fresh && hit && Date.now() - hit.at < MOOD_CACHE_MS) {
      setState({ mood: id, status: 'ready', tracks: hit.tracks })
      return
    }
    if (!isOnline()) {
      setState({ mood: id, status: 'offline', tracks: [] })
      return
    }
    setState({ mood: id, status: 'loading', tracks: [] })
    load(id).then(
      (tracks) => {
        if (asked.current === req) setState({ mood: id, status: tracks.length > 0 ? 'ready' : 'error', tracks })
      },
      () => {
        if (asked.current === req) setState({ mood: id, status: 'error', tracks: [] })
      }
    )
  }, [])

  const select = useCallback(
    (id: MoodId) => {
      if (state.mood === id) {
        asked.current++
        setState(IDLE)
      } else {
        open(id, false)
      }
    },
    [state.mood, open]
  )

  const retry = useCallback(() => {
    if (state.mood) open(state.mood, true)
  }, [state.mood, open])

  // Offline when the mood was picked: build it once the connection is back.
  useEffect(() => {
    if (state.status !== 'offline' || !state.mood) return
    const mood = state.mood
    const onOnline = () => open(mood, false)
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [state.status, state.mood, open])

  // Open the first mood by default so songs are visible right away.
  useEffect(() => {
    const first = MOODS[0]
    if (first) open(first.id, false)
  }, [open])

  // Leaving Home: answers that arrive later are dropped.
  useEffect(() => {
    const requests = asked
    return () => {
      requests.current++
    }
  }, [])

  return { ...state, select, retry }
}
