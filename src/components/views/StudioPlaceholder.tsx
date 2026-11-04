import { Box } from '../ui'

export function StudioPlaceholder() {
  return (
    <div className="p-8 max-w-2xl mx-auto flex flex-col items-center justify-center text-center gap-4 min-h-[50vh]">
      <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-400">
        <Box className="w-7 h-7 text-[var(--accent-primary)]" />
      </div>
      <div>
        <h2 className="text-lg font-semibold text-white">3D Visualizer Studio</h2>
        <p className="text-xs text-neutral-400 mt-1 max-w-md">
          Three.js interactive visualizer scenes (Turntable, Tunnel, Waveform) are scheduled for <strong>Phase 8</strong>.
        </p>
      </div>
    </div>
  )
}

