import { create } from 'zustand'

export type ActiveTab = 'home' | 'search' | 'library' | 'visualizer' | 'settings' | 'now-playing'
export type PerformanceTier = 'low' | 'medium' | 'high'

const getDefaultPerformanceTier = (): PerformanceTier => {
  if (typeof window === 'undefined') return 'high'
  const isMobile = window.matchMedia('(max-width: 768px)').matches
  const tier: PerformanceTier = isMobile ? 'low' : 'high'
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.tier = tier
  }
  return tier
}

interface UIState {
  activeTab: ActiveTab
  isLyricsOpen: boolean
  isQueueOpen: boolean
  visualizerMode: 'turntable' | 'wave' | 'tunnel'
  performanceTier: PerformanceTier
  setActiveTab: (tab: ActiveTab) => void
  setIsLyricsOpen: (open: boolean) => void
  setIsQueueOpen: (open: boolean) => void
  setVisualizerMode: (mode: 'turntable' | 'wave' | 'tunnel') => void
  setPerformanceTier: (tier: PerformanceTier) => void
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'home',
  isLyricsOpen: false,
  isQueueOpen: false,
  visualizerMode: 'turntable',
  performanceTier: getDefaultPerformanceTier(),
  setActiveTab: (activeTab) => set({ activeTab }),
  setIsLyricsOpen: (isLyricsOpen) => set({ isLyricsOpen }),
  setIsQueueOpen: (isQueueOpen) => set({ isQueueOpen }),
  setVisualizerMode: (visualizerMode) => set({ visualizerMode }),
  setPerformanceTier: (performanceTier) => {
    set({ performanceTier })
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.tier = performanceTier
    }
  },
}))
