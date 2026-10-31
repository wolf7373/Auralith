import { create } from 'zustand'

export type ActiveTab = 'home' | 'search' | 'library' | 'visualizer'

interface UIState {
  activeTab: ActiveTab
  isLyricsOpen: boolean
  isQueueOpen: boolean
  visualizerMode: 'turntable' | 'wave' | 'tunnel'
  setActiveTab: (tab: ActiveTab) => void
  setIsLyricsOpen: (open: boolean) => void
  setIsQueueOpen: (open: boolean) => void
  setVisualizerMode: (mode: 'turntable' | 'wave' | 'tunnel') => void
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'home',
  isLyricsOpen: false,
  isQueueOpen: false,
  visualizerMode: 'turntable',
  setActiveTab: (activeTab) => set({ activeTab }),
  setIsLyricsOpen: (isLyricsOpen) => set({ isLyricsOpen }),
  setIsQueueOpen: (isQueueOpen) => set({ isQueueOpen }),
  setVisualizerMode: (visualizerMode) => set({ visualizerMode }),
}))

