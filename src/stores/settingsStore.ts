import { create } from 'zustand'
import { persist } from 'zustand/middleware'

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

  setQueueRemainingOnSearchClick: (enabled: boolean) => void
  setAutoSwitchAudioOnMismatch: (enabled: boolean) => void
  setOfficialVideoFallback: (mode: OfficialVideoFallbackMode) => void
  setAllowAutoCaptions: (enabled: boolean) => void
  setSmartPrevious: (enabled: boolean) => void
  setSwipeDirection: (direction: SwipeDirection) => void
  setLyricsScriptDefault: (mode: LyricsScriptMode) => void
  setScriptOverride: (script: string, pref: 'original' | 'roman') => void
  setDismissedSwipeHint: (dismissed: boolean) => void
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
    }),
    {
      name: 'again-gain-settings',
    }
  )
)
