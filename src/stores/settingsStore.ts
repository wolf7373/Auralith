import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type OfficialVideoFallbackMode = 'audio_only' | 'allow_lyric_video'

interface SettingsState {
  queueRemainingOnSearchClick: boolean
  autoSwitchAudioOnMismatch: boolean
  officialVideoFallback: OfficialVideoFallbackMode
  allowAutoCaptions: boolean
  setQueueRemainingOnSearchClick: (enabled: boolean) => void
  setAutoSwitchAudioOnMismatch: (enabled: boolean) => void
  setOfficialVideoFallback: (mode: OfficialVideoFallbackMode) => void
  setAllowAutoCaptions: (enabled: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      queueRemainingOnSearchClick: true,
      autoSwitchAudioOnMismatch: false,
      officialVideoFallback: 'audio_only',
      allowAutoCaptions: false,
      setQueueRemainingOnSearchClick: (queueRemainingOnSearchClick) =>
        set({ queueRemainingOnSearchClick }),
      setAutoSwitchAudioOnMismatch: (autoSwitchAudioOnMismatch) =>
        set({ autoSwitchAudioOnMismatch }),
      setOfficialVideoFallback: (officialVideoFallback) =>
        set({ officialVideoFallback }),
      setAllowAutoCaptions: (allowAutoCaptions) =>
        set({ allowAutoCaptions }),
    }),
    {
      name: 'again-gain-settings',
    }
  )
)
