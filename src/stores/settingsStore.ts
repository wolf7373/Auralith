import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsState {
  queueRemainingOnSearchClick: boolean
  setQueueRemainingOnSearchClick: (enabled: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      queueRemainingOnSearchClick: true,
      setQueueRemainingOnSearchClick: (queueRemainingOnSearchClick) =>
        set({ queueRemainingOnSearchClick }),
    }),
    {
      name: 'again-gain-settings',
    }
  )
)
