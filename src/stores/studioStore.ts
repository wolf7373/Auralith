import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QualityId, SceneId } from '../services/visualizer/quality'

interface StudioState {
  scene: SceneId
  quality: QualityId
  /** User picked the light 2D mode (low-spec devices), even when WebGL works. */
  force2d: boolean
  setScene: (scene: SceneId) => void
  setQuality: (quality: QualityId) => void
  setForce2d: (force2d: boolean) => void
}

export const useStudioStore = create<StudioState>()(
  persist(
    (set) => ({
      scene: 'vinyl',
      quality: 'medium',
      force2d: false,
      setScene: (scene) => set({ scene }),
      setQuality: (quality) => set({ quality }),
      setForce2d: (force2d) => set({ force2d }),
    }),
    { name: 'again-gain-studio' }
  )
)
