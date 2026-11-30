import { useSettingsStore } from '../../stores/settingsStore'
import { CROSSFADE_CHOICES, canFadeVolume } from '../../services/playback/crossfadePlan'

const chip = (on: boolean) =>
  `px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
    on
      ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--text-primary)]'
      : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
  }`

/** Phase 6b: crossfade length between local songs (SPEC A10). YouTube songs always switch without a fade (REG-06). */
export function SettingsCrossfadeRow() {
  const seconds = useSettingsStore((s) => s.crossfadeSeconds)
  const setSeconds = useSettingsStore((s) => s.setCrossfadeSeconds)

  return (
    <div className="p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] space-y-2.5">
      <div>
        <p className="text-xs font-semibold text-[var(--text-primary)]">Crossfade (sirf local files)</p>
        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
          Ek local gaana khatam hote waqt agla local gaana dheere se aata hai. YouTube gaano par crossfade nahi hota.
          Repeat-one aur sleep timer "gaana khatam hone par" mein bhi nahi.
        </p>
        {!canFadeVolume() && (
          <p className="text-[11px] text-[var(--text-secondary)] mt-1">
            Is browser mein volume badla nahi ja sakta (iPhone/iPad), isliye yahan crossfade nahi hoga.
          </p>
        )}
      </div>
      <div role="radiogroup" aria-label="Crossfade length" className="flex flex-wrap gap-2">
        {CROSSFADE_CHOICES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={seconds === s} className={chip(seconds === s)} onClick={() => setSeconds(s)}>
            {s === 0 ? 'Off' : `${s}s`}
          </button>
        ))}
      </div>
    </div>
  )
}
