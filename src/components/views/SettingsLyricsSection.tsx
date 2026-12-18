import { useSettingsStore, type LyricsScriptMode } from '../../stores/settingsStore'

export function SettingsLyricsSection() {
  const autoSwitchAudio = useSettingsStore((s) => s.autoSwitchAudioOnMismatch)
  const setAutoSwitchAudio = useSettingsStore((s) => s.setAutoSwitchAudioOnMismatch)
  const allowAutoCaptions = useSettingsStore((s) => s.allowAutoCaptions)
  const setAllowAutoCaptions = useSettingsStore((s) => s.setAllowAutoCaptions)
  const lyricsScriptDefault = useSettingsStore((s) => s.lyricsScriptDefault)
  const setLyricsScriptDefault = useSettingsStore((s) => s.setLyricsScriptDefault)

  const SCRIPT_OPTIONS: { id: LyricsScriptMode; label: string; desc: string }[] = [
    { id: 'auto', label: 'Auto', desc: 'Devanagari original, baaki regional scripts Roman' },
    { id: 'original', label: 'Original', desc: 'Original native script mein dikhao' },
    { id: 'roman', label: 'Roman', desc: 'Hinglish / English script prefer karo' },
  ]

  return (
    <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
      <div>
        <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Lyrics Sync &amp; Script</h2>
        <p className="text-xs text-[var(--text-secondary)]">Manage automatic audio fallback, captions, and script defaults</p>
      </div>

      {/* Lyrics Script Preference */}
      <div className="p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)] space-y-2">
        <div>
          <p className="text-xs font-semibold text-[var(--text-primary)]">Lyrics script default</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Choose preferred text rendering style for song lyrics</p>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {SCRIPT_OPTIONS.map((opt) => {
            const isSelected = lyricsScriptDefault === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLyricsScriptDefault(opt.id)}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{opt.label}</span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)]" />}
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1 line-clamp-2 leading-tight">{opt.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)]">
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
            autoSwitchAudio ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
          }`}
        >
          <span className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${autoSwitchAudio ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)]">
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
            allowAutoCaptions ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
          }`}
        >
          <span className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${allowAutoCaptions ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
    </section>
  )
}
