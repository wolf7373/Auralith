import { useUIStore, type PerformanceTier } from '../../stores/uiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { AlertCircle } from '../ui'
import { SettingsVideoFallbackSection } from './SettingsVideoFallbackSection'

const TIERS: { id: PerformanceTier; label: string; desc: string }[] = [
  { id: 'low', label: 'Low', desc: 'Static aurora, animations disabled' },
  { id: 'medium', label: 'Medium', desc: 'Reduced motion, no disc spin' },
  { id: 'high', label: 'High', desc: 'Full glow & smooth 60fps motion' },
]

export function SettingsView() {
  const performanceTier = useUIStore((s) => s.performanceTier)
  const setPerformanceTier = useUIStore((s) => s.setPerformanceTier)
  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const setQueueRemaining = useSettingsStore((s) => s.setQueueRemainingOnSearchClick)
  const autoSwitchAudio = useSettingsStore((s) => s.autoSwitchAudioOnMismatch)
  const setAutoSwitchAudio = useSettingsStore((s) => s.setAutoSwitchAudioOnMismatch)

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6 select-none">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Settings</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1">Preferences &amp; System Configuration</p>
      </div>

      {/* Appearance & Performance */}
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance &amp; Performance</h2>
          <p className="text-xs text-[var(--text-secondary)]">Adjust visuals according to your device capabilities</p>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {TIERS.map((tier) => {
            const isSelected = performanceTier === tier.id
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setPerformanceTier(tier.id)}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-glow-subtle)] border-[var(--color-primary)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--color-primary)]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{tier.label}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />}
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1 line-clamp-2 leading-tight">{tier.desc}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Search & Discovery Settings */}
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Search &amp; Discovery</h2>
          <p className="text-xs text-[var(--text-secondary)]">Configure queue population behavior on search</p>
        </div>
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
          <div className="pr-4">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Search click: queue the rest of the results</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">When playing a track from search results, add remaining results to Up next</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={queueRemaining}
            aria-label="Search click queue rest of results toggle"
            onClick={() => setQueueRemaining(!queueRemaining)}
            className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
              queueRemaining ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full bg-white transition-transform ${queueRemaining ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
      </section>

      {/* Lyrics Auto-Sync Settings */}
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Lyrics Sync</h2>
          <p className="text-xs text-[var(--text-secondary)]">Manage automatic audio fallback on lyrics mismatch</p>
        </div>
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
          <div className="pr-4">
            <p className="text-xs font-semibold text-[var(--text-primary)]">Lyrics match na ho to audio version khud chalao</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">If video duration differs significantly from lyrics, automatically switch to studio audio version</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSwitchAudio}
            aria-label="Auto switch to audio on lyrics mismatch toggle"
            onClick={() => setAutoSwitchAudio(!autoSwitchAudio)}
            className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
              autoSwitchAudio ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full bg-white transition-transform ${autoSwitchAudio ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
      </section>

      {/* Video Fallback Mode */}
      <SettingsVideoFallbackSection />

      {/* Playback Settings */}
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Playback Engine</h2>
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2.5 text-amber-200 text-xs">
          <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Lock-Screen Playback:</strong> Chrome/Safari par screen lock hone par YouTube ruk sakta hai. Background playback ke liye Firefox/Brave ya local audio use karo.
          </p>
        </div>
      </section>

      {/* About */}
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">About Again-gain</h2>
          <p className="text-xs text-[var(--text-secondary)]">Modern Hybrid Music Experience</p>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[var(--accent-primary)]">
          v0.1.0
        </span>
      </section>
    </div>
  )
}
