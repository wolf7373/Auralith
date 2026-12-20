import { useSettingsStore } from '../../stores/settingsStore'

/** Radio on/off: before the queue runs out, similar songs are added at the end. */
export function SettingsRadioRow() {
  const radioEnabled = useSettingsStore((s) => s.radioEnabled)
  const setRadioEnabled = useSettingsStore((s) => s.setRadioEnabled)

  return (
    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
      <div className="pr-4">
        <p id="settings-radio-label" className="text-xs font-semibold text-[var(--text-primary)]">
          Radio: add similar songs
        </p>
        <p id="settings-radio-desc" className="text-[11px] text-[var(--text-muted)] mt-0.5">
          Adds 5 similar songs when fewer than 3 remain.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={radioEnabled}
        aria-labelledby="settings-radio-label"
        aria-describedby="settings-radio-desc"
        onClick={() => setRadioEnabled(!radioEnabled)}
        className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
          radioEnabled ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
        }`}
      >
        <span
          className={`w-5 h-5 rounded-full bg-[var(--text-primary)] transition-transform ${radioEnabled ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </button>
    </div>
  )
}
