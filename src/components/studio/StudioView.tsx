import { useState } from 'react'
import { useStudioStore } from '../../stores/studioStore'
import { usePlayerStore } from '../../stores/playerStore'
import { hasWebGL, QUALITY } from '../../services/visualizer/quality'
import type { VizMode } from '../../services/visualizer/audioFeed'
import { useStudioFeed } from './useStudioFeed'
import { StudioControls } from './StudioControls'
import { ThreeStage } from './ThreeStage'
import { FallbackStage } from './FallbackStage'

const BADGE: Record<VizMode, { label: string; hint: string }> = {
  live: { label: 'Live FFT', hint: 'Aapki local file ka asli audio spectrum.' },
  sim: { label: 'Beat Simulation', hint: 'YouTube se audio data nahi milta, isliye ye beat simulated hai, gaane ka asli spectrum nahi.' },
}

/** Phase 8: 3D Visualizer Studio (Three.js scenes, honest mode badge, quality presets, 2D fallback). */
export function StudioView() {
  const { scene, quality: qualityId, force2d } = useStudioStore()
  const track = usePlayerStore((s) => s.currentTrack)
  const { feed, mode } = useStudioFeed()
  const [webglOk, setWebglOk] = useState(hasWebGL)
  const [fps, setFps] = useState<number | null>(null)
  const quality = QUALITY[qualityId]
  const use2d = force2d || !webglOk
  const badge = BADGE[mode]

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto flex flex-col gap-4 h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">3D Studio</h2>
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
            {track ? `${track.title} · ${track.artist}` : 'Koi gaana chalao, visualizer uske saath chalega.'}
          </p>
        </div>
        <span
          data-testid="viz-mode-badge"
          data-mode={mode}
          title={badge.hint}
          className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
        >
          {badge.label}
        </span>
      </div>

      <StudioControls webglOk={webglOk} />

      <div className="relative flex-1 min-h-[320px] rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-base)]">
        {use2d ? (
          <FallbackStage quality={quality} feed={feed} onFps={setFps} />
        ) : (
          <ThreeStage scene={scene} quality={quality} feed={feed} onFps={setFps} onFail={() => setWebglOk(false)} />
        )}
        <span data-testid="viz-fps" className="absolute bottom-2 right-3 text-[10px] font-mono text-[var(--text-muted)]">
          {use2d ? '2D' : 'WebGL'} · {quality.id}
          {fps !== null ? ` · ${fps} FPS` : ''}
        </span>
      </div>
      <p className="text-[11px] text-[var(--text-muted)]">{badge.hint}</p>
    </div>
  )
}
