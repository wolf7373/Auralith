import { useCallback, useEffect, useState } from 'react'
import type { Track } from '../types'
import { useLibraryStore } from '../stores/libraryStore'
import { isOnline } from '../services/network/onlineStatus'
import {
  MIX_MIN_HISTORY,
  buildWeeklyMix,
  clearWeeklyMix,
  distinctHistoryCount,
  isoWeekKey,
  loadWeeklyMix,
} from '../services/reco/weeklyMix'

export type WeeklyMixStatus = 'empty' | 'loading' | 'ready' | 'error' | 'offline'

interface MixState {
  week: string | null
  tracks: Track[]
  failed: 'error' | 'offline' | null
}

/** After a failed build, Home waits this long before trying again on its own ("Try again" does not wait). */
export const MIX_RETRY_AFTER_MS = 10 * 60 * 1000
let lastFailedAt = 0

/** One build at a time across the app (StrictMode mounts twice; Home can remount while a build runs). */
let building: Promise<Track[]> | null = null

function startBuild(): Promise<Track[]> {
  if (!building) {
    building = buildWeeklyMix()
      .then(
        (tracks) => {
          if (tracks.length === 0) lastFailedAt = Date.now()
          return tracks
        },
        (err: unknown) => {
          lastFailedAt = Date.now()
          throw err
        }
      )
      .finally(() => {
        building = null
      })
  }
  return building
}

/** Tests: forget the last failure. */
export function resetWeeklyMixRetry(): void {
  lastFailedAt = 0
}

/**
 * This week's "For you" mix: from the cache if built this week, otherwise built once (needs a few songs in history
 * and a connection). `rebuild` makes a fresh one.
 */
export function useWeeklyMix(): { status: WeeklyMixStatus; tracks: Track[]; rebuild: () => void } {
  const week = isoWeekKey()
  const enoughHistory = useLibraryStore((s) => distinctHistoryCount(s.history) >= MIX_MIN_HISTORY)
  const [state, setState] = useState<MixState>(() => {
    const cached = loadWeeklyMix(week)
    return { week: cached ? week : null, tracks: cached ?? [], failed: null }
  })

  const ready = state.week === week && state.tracks.length > 0
  const status: WeeklyMixStatus = ready ? 'ready' : !enoughHistory ? 'empty' : state.failed ?? 'loading'

  useEffect(() => {
    if (status !== 'loading') return
    let cancelled = false
    if (!isOnline()) {
      setState((s) => ({ ...s, failed: 'offline' }))
      return
    }
    if (Date.now() - lastFailedAt < MIX_RETRY_AFTER_MS) {
      setState((s) => ({ ...s, failed: 'error' }))
      return
    }
    void startBuild()
      .then((tracks) => {
        if (cancelled) return
        setState(tracks.length > 0 ? { week, tracks, failed: null } : (s) => ({ ...s, failed: 'error' }))
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, failed: 'error' }))
      })
    return () => {
      cancelled = true
    }
  }, [status, week])

  // Offline when Home opened: build once the connection is back.
  useEffect(() => {
    const onOnline = () => setState((s) => (s.failed === 'offline' ? { ...s, failed: null } : s))
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  const rebuild = useCallback(() => {
    lastFailedAt = 0
    clearWeeklyMix()
    setState({ week: null, tracks: [], failed: null })
  }, [])

  return { status, tracks: ready ? state.tracks : [], rebuild }
}
