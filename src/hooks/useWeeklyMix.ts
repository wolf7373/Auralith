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

export type WeeklyMixStatus = 'empty' | 'loading' | 'ready' | 'error'

interface MixState {
  week: string | null
  tracks: Track[]
  failed: boolean
}

/** One build at a time across the app (StrictMode mounts twice; Home can remount while a build runs). */
let building: Promise<Track[]> | null = null

function startBuild(): Promise<Track[]> {
  if (!building) {
    building = buildWeeklyMix().finally(() => {
      building = null
    })
  }
  return building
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
    return { week: cached ? week : null, tracks: cached ?? [], failed: false }
  })

  const ready = state.week === week && state.tracks.length > 0
  const status: WeeklyMixStatus = ready ? 'ready' : !enoughHistory ? 'empty' : state.failed ? 'error' : 'loading'

  useEffect(() => {
    if (status !== 'loading') return
    let cancelled = false
    if (!isOnline()) {
      setState((s) => ({ ...s, failed: true }))
      return
    }
    void startBuild()
      .then((tracks) => {
        if (cancelled) return
        setState(tracks.length > 0 ? { week, tracks, failed: false } : (s) => ({ ...s, failed: true }))
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, failed: true }))
      })
    return () => {
      cancelled = true
    }
  }, [status, week])

  const rebuild = useCallback(() => {
    clearWeeklyMix()
    setState({ week: null, tracks: [], failed: false })
  }, [])

  return { status, tracks: ready ? state.tracks : [], rebuild }
}
