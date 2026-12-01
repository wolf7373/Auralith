import { useUIStore, type PerformanceTier } from '../../stores/uiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { BackgroundPlaybackNote } from '../player/BackgroundPlaybackNote'
import { SettingsVideoFallbackSection } from './SettingsVideoFallbackSection'
import { SettingsSleepTimerSection } from './SettingsSleepTimerSection'
import { SettingsLyricsSection } from './SettingsLyricsSection'
import { SettingsLibraryBackupSection } from './SettingsLibraryBackupSection'
import { SettingsPlaybackControlsSection } from './SettingsPlaybackControlsSection'
import { SettingsDebugLogSection } from './SettingsDebugLogSection'
import { SettingsSyncSection } from './SettingsSyncSection'
import { APP_NAME } from '../../config/app'

const TIERS: { id: PerformanceTier; label: string; desc: string }[] = [
  { id: 'low', label: 'Low', desc: 'Still aura, no 3D stage' },
  { id: 'medium', label: 'Medium', desc: '3D stage, lighter on the battery' },
  { id: 'high', label: 'High', desc: 'Full 3D stage, sharpest edges' },
]

export function SettingsView() {
  const performanceTier = useUIStore((s) => s.performanceTier)
  const setPerformanceTier = useUIStore((s) => s.setPerformanceTier)
  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const setQueueRemaining = useSettingsStore((s) => s.setQueueRemainingOnSearchClick)

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-5 select-none">
      <header className="pb-3">
        <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.02] text-[2.5rem] md:text-[3.5rem] text-[var(--text-primary)]">Settings</h1>
        <p lang="hi" className="mt-1.5 text-sm md:text-base font-semibold text-[var(--color-primary-soft)]">
          सेटिंग्स
        </p>
      </header>

      {/* Appearance & Performance */}
      <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Appearance &amp; Performance</h2>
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
                aria-pressed={isSelected}
                className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{tier.label}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)]" />}
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1 line-clamp-2 leading-tight">{tier.desc}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Search & Discovery Settings */}
      <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Search &amp; Discovery</h2>
          <p className="text-xs text-[var(--text-secondary)]">Configure queue population behavior on search</p>
        </div>
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)]">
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
              queueRemaining ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${queueRemaining ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
      </section>

      {/* Lyrics Auto-Sync Settings */}
      <SettingsLyricsSection />

      {/* Sleep Timer */}
      <SettingsSleepTimerSection />

      {/* Playback Controls & Smart Previous */}
      <SettingsPlaybackControlsSection />

      {/* Video Fallback Mode */}
      <SettingsVideoFallbackSection />

      {/* Lock-screen note: mobile Chrome/Safari with a YouTube track only, dismissable (Phase 9) */}
      <BackgroundPlaybackNote />

      {/* Playback Debug Log */}
      <SettingsDebugLogSection />

      {/* Devices sync (Phase 7): hidden when the build has no Supabase config */}
      <SettingsSyncSection />

      {/* Library Backup & Restore */}
      <SettingsLibraryBackupSection />

      {/* About */}
      <section className="p-5 md:p-6 rounded-[28px] glass flex items-center justify-between">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">About {APP_NAME}</h2>
          <p className="text-xs text-[var(--text-secondary)]">YouTube, synced lyrics and your own files, in one player</p>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-[var(--accent-primary)]">
          v0.1.0
        </span>
      </section>
    </div>
  )
}
