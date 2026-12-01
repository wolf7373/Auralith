import { useSettingsStore } from '../../stores/settingsStore'
import { SettingsCrossfadeRow } from './SettingsCrossfadeRow'
import { SettingsRadioRow } from './SettingsRadioRow'

export function SettingsPlaybackControlsSection() {
  const smartPrevious = useSettingsStore((s) => s.smartPrevious)
  const setSmartPrevious = useSettingsStore((s) => s.setSmartPrevious)
  const swipeDirection = useSettingsStore((s) => s.swipeDirection)
  const setSwipeDirection = useSettingsStore((s) => s.setSwipeDirection)

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Playback Behavior</h2>
        <p className="text-xs text-[var(--text-secondary)]">Configure Previous button, swipe gestures, Radio and crossfade</p>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
        <div className="pr-4">
          <p className="text-xs font-semibold text-[var(--text-primary)]">Smart previous: 3s se zyada ho to restart</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Default OFF: 1 press = hamesha pichla gaana (history se). ON par: 3s ke baad gaana restart hota hai.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={smartPrevious}
          aria-label="Smart previous toggle"
          onClick={() => setSmartPrevious(!smartPrevious)}
          className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
            smartPrevious ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              smartPrevious ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
        <div className="pr-4">
          <p className="text-xs font-semibold text-[var(--text-primary)]">Swipe direction</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {swipeDirection === 'normal'
              ? 'Normal: Swipe Right = Next, Swipe Left = Previous'
              : 'Reversed: Swipe Left = Next, Swipe Right = Previous'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={swipeDirection === 'reversed'}
          aria-label="Swipe direction toggle"
          onClick={() => setSwipeDirection(swipeDirection === 'normal' ? 'reversed' : 'normal')}
          className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
            swipeDirection === 'reversed' ? 'bg-[var(--color-primary)]' : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-white transition-transform ${
              swipeDirection === 'reversed' ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <SettingsRadioRow />

      <SettingsCrossfadeRow />
    </section>
  )
}
