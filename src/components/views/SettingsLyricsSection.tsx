import { useSettingsStore } from '../../stores/settingsStore'

export function SettingsLyricsSection() {
  const autoSwitchAudio = useSettingsStore((s) => s.autoSwitchAudioOnMismatch)
  const setAutoSwitchAudio = useSettingsStore((s) => s.setAutoSwitchAudioOnMismatch)
  const allowAutoCaptions = useSettingsStore((s) => s.allowAutoCaptions)
  const setAllowAutoCaptions = useSettingsStore((s) => s.setAllowAutoCaptions)

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Lyrics Sync</h2>
        <p className="text-xs text-[var(--text-secondary)]">Manage automatic audio fallback and captions</p>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
        <div className="pr-4">
          <p className="text-xs font-semibold text-[var(--text-primary)]">Lyrics match na ho to audio version khud chalao</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Switch to studio audio version on duration mismatch</p>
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

      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
        <div className="pr-4">
          <p className="text-xs font-semibold text-[var(--text-primary)]">Auto captions bhi dikhao (galat ho sakte hain)</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Show YouTube auto-generated captions when no manual lyrics exist</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={allowAutoCaptions}
          aria-label="Allow auto captions toggle"
          onClick={() => setAllowAutoCaptions(!allowAutoCaptions)}
          className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
            allowAutoCaptions ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
          }`}
        >
          <span className={`w-5 h-5 rounded-full bg-white transition-transform ${allowAutoCaptions ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
    </section>
  )
}

