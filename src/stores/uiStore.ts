import { create } from 'zustand'

export type ActiveTab = 'home' | 'search' | 'library' | 'visualizer' | 'settings' | 'now-playing' | 'playlist'
export type LibraryTab = 'all' | 'playlists' | 'liked' | 'local' | 'history'
export type PerformanceTier = 'low' | 'medium' | 'high'

const DOCK_OPEN_KEY = 'again-gain-dock-open'

const readDockOpen = (): boolean => {
  try {
    if (typeof window === 'undefined') return true
    const raw = window.localStorage.getItem(DOCK_OPEN_KEY)
    return raw === null ? true : raw === '1'
  } catch {
    return true
  }
}

const getDefaultPerformanceTier = (): PerformanceTier => {
  if (typeof window === 'undefined') return 'high'
  const isMobile = window.matchMedia('(max-width: 768px)').matches
  // Phones get 'medium' (the 3D stage runs lighter). Only weak devices (<= 2 GB RAM or < 4 cores) get 'low' (no WebGL).
  const nav = navigator as Navigator & { deviceMemory?: number }
  const isWeak = (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) < 4
  const tier: PerformanceTier = isWeak ? 'low' : isMobile ? 'medium' : 'high'
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.tier = tier
  }
  return tier
}

interface UIState {
  activeTab: ActiveTab
  activePlaylistId: string | null
  libraryTab: LibraryTab
  isLyricsOpen: boolean
  isQueueOpen: boolean
  visualizerMode: 'turntable' | 'wave' | 'tunnel'
  performanceTier: PerformanceTier
  setActiveTab: (tab: ActiveTab) => void
  setActivePlaylistId: (id: string | null) => void
  setLibraryTab: (tab: LibraryTab) => void
  setIsLyricsOpen: (open: boolean) => void
  setIsQueueOpen: (open: boolean) => void
  setVisualizerMode: (mode: 'turntable' | 'wave' | 'tunnel') => void
  setPerformanceTier: (tier: PerformanceTier) => void
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'home',
  activePlaylistId: null,
  libraryTab: 'all',
  isLyricsOpen: false,
  isQueueOpen: readDockOpen(),
  visualizerMode: 'turntable',
  performanceTier: getDefaultPerformanceTier(),
  setActiveTab: (activeTab) => set({ activeTab }),
  setActivePlaylistId: (activePlaylistId) => set({ activePlaylistId }),
  setLibraryTab: (libraryTab) => set({ libraryTab }),
  setIsLyricsOpen: (isLyricsOpen) => set({ isLyricsOpen }),
  setIsQueueOpen: (isQueueOpen) => {
    set({ isQueueOpen })
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(DOCK_OPEN_KEY, isQueueOpen ? '1' : '0')
      }
    } catch {
      // Ignore storage errors in private mode
    }
  },
  setVisualizerMode: (visualizerMode) => set({ visualizerMode }),
  setPerformanceTier: (performanceTier) => {
    set({ performanceTier })
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.tier = performanceTier
    }
  },
}))
