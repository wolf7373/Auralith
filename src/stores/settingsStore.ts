import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { setPlaybackLogEnabled as syncPlaybackLogFlag } from '../services/debug/playbackLog'

export type OfficialVideoFallbackMode = 'audio_only' | 'allow_lyric_video'
export type SwipeDirection = 'normal' | 'reversed'
export type LyricsScriptMode = 'auto' | 'original' | 'roman'

interface SettingsState {
  queueRemainingOnSearchClick: boolean
  autoSwitchAudioOnMismatch: boolean
  officialVideoFallback: OfficialVideoFallbackMode
  allowAutoCaptions: boolean
  smartPrevious: boolean
  swipeDirection: SwipeDirection
  lyricsScriptDefault: LyricsScriptMode
  scriptOverrides: Record<string, 'original' | 'roman'>
  hasDismissedSwipeHint: boolean
  /** Phase 6b: seconds of crossfade between local songs; 0 = off (default). YouTube never crossfades. */
  crossfadeSeconds: number
  /** Radio: when the queue is about to run out, similar songs are added to it (default ON). */
  radioEnabled: boolean
  /** Opt-in in-memory + session playback log for troubleshooting (default OFF). */
  playbackLogEnabled: boolean

  setQueueRemainingOnSearchClick: (enabled: boolean) => void
  setAutoSwitchAudioOnMismatch: (enabled: boolean) => void
  setOfficialVideoFallback: (mode: OfficialVideoFallbackMode) => void
  setAllowAutoCaptions: (enabled: boolean) => void
  setSmartPrevious: (enabled: boolean) => void
  setSwipeDirection: (direction: SwipeDirection) => void
  setLyricsScriptDefault: (mode: LyricsScriptMode) => void
  setScriptOverride: (script: string, pref: 'original' | 'roman') => void
  setDismissedSwipeHint: (dismissed: boolean) => void
  setCrossfadeSeconds: (seconds: number) => void
  setRadioEnabled: (enabled: boolean) => void
  setPlaybackLogEnabled: (enabled: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      queueRemainingOnSearchClick: true,
      autoSwitchAudioOnMismatch: false,
      officialVideoFallback: 'audio_only',
      allowAutoCaptions: false,
      smartPrevious: false,
      swipeDirection: 'normal',
      lyricsScriptDefault: 'auto',
      scriptOverrides: {},
      hasDismissedSwipeHint: false,
      crossfadeSeconds: 0,
      radioEnabled: true,
      playbackLogEnabled: false,

      setQueueRemainingOnSearchClick: (queueRemainingOnSearchClick) =>
        set({ queueRemainingOnSearchClick }),
      setAutoSwitchAudioOnMismatch: (autoSwitchAudioOnMismatch) =>
        set({ autoSwitchAudioOnMismatch }),
      setOfficialVideoFallback: (officialVideoFallback) =>
        set({ officialVideoFallback }),
      setAllowAutoCaptions: (allowAutoCaptions) =>
        set({ allowAutoCaptions }),
      setSmartPrevious: (smartPrevious) => set({ smartPrevious }),
      setSwipeDirection: (swipeDirection) => set({ swipeDirection }),
      setLyricsScriptDefault: (lyricsScriptDefault) => set({ lyricsScriptDefault }),
      setScriptOverride: (script, pref) =>
        set((state) => ({
          scriptOverrides: { ...state.scriptOverrides, [script]: pref },
        })),
      setDismissedSwipeHint: (hasDismissedSwipeHint) => set({ hasDismissedSwipeHint }),
      setCrossfadeSeconds: (seconds) => set({ crossfadeSeconds: Math.max(0, Math.min(12, Math.round(seconds))) }),
      setRadioEnabled: (radioEnabled) => set({ radioEnabled }),
      setPlaybackLogEnabled: (playbackLogEnabled) => {
        syncPlaybackLogFlag(playbackLogEnabled)
        set({ playbackLogEnabled })
      },
    }),
    {
      name: 'again-gain-settings',
      onRehydrateStorage: () => (state) => {
        if (state) syncPlaybackLogFlag(Boolean(state.playbackLogEnabled))
      },
    }
  )
)
