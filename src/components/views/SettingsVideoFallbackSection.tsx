import { useSettingsStore } from '../../stores/settingsStore'

const OPTIONS: { id: 'audio_only' | 'allow_lyric_video'; label: string; desc: string }[] = [
  {
    id: 'audio_only',
    label: 'Audio only (Default)',
    desc: 'Play full audio and hide the video box',
  },
  {
    id: 'allow_lyric_video',
    label: 'Allow lyric video',
    desc: 'Show clean lyric videos with matching duration',
  },
]

export function SettingsVideoFallbackSection() {
  const officialVideoFallback = useSettingsStore((s) => s.officialVideoFallback)
  const setOfficialVideoFallback = useSettingsStore((s) => s.setOfficialVideoFallback)

  return (
    <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
      <div>
        <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">When official video is unavailable</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
        {OPTIONS.map((opt) => {
          const isSelected = officialVideoFallback === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setOfficialVideoFallback(opt.id)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--color-primary-tint)] border-[var(--aura-1)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-glass)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{opt.label}</span>
                {isSelected && <span className="w-2 h-2 rounded-full bg-[var(--aura-1)] shadow-[0_0_8px_var(--aura-1)]" />}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                {opt.desc}
              </p>
            </button>
          )
        })}
      </div>
    </section>
  )
}

