import { useStudioStore } from '../../stores/studioStore'
import type { QualityId, SceneId } from '../../services/visualizer/quality'

const SCENES: Array<{ id: SceneId; label: string }> = [
  { id: 'vinyl', label: 'Vinyl Turntable' },
  { id: 'wave', label: 'Particle Wave' },
  { id: 'tunnel', label: 'Cyber Tunnel' },
]
const QUALITIES: Array<{ id: QualityId; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
]

const chip = (on: boolean) =>
  `px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
    on
      ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--text-primary)]'
      : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
  }`

/** Scene, quality and light-mode pickers for the Studio. */
export function StudioControls({ webglOk }: { webglOk: boolean }) {
  const { scene, quality, force2d, liveFft, setScene, setQuality, setForce2d, setLiveFft } = useStudioStore()
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Visualizer" className="flex flex-wrap gap-2">
        {SCENES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={scene === s.id} className={chip(scene === s.id)} onClick={() => setScene(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Quality" className="flex gap-2">
          {QUALITIES.map((q) => (
            <button key={q.id} type="button" role="radio" aria-checked={quality === q.id} className={chip(quality === q.id)} onClick={() => setQuality(q.id)}>
              {q.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
          <input type="checkbox" checked={force2d || !webglOk} disabled={!webglOk} onChange={(e) => setForce2d(e.target.checked)} />
          Light mode (2D)
        </label>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer" title="Sirf local files. Phone lock par abhi test nahi hua.">
          <input type="checkbox" checked={liveFft} onChange={(e) => setLiveFft(e.target.checked)} />
          Live FFT (local files, beta)
        </label>
      </div>
    </div>
  )
}
