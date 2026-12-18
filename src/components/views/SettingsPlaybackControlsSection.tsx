import { useSettingsStore } from '../../stores/settingsStore'
import { SettingsRadioRow } from './SettingsRadioRow'
import { SettingsCrossfadeRow } from './SettingsCrossfadeRow'

export function SettingsPlaybackControlsSection() {
  const smartPrevious = useSettingsStore((s) => s.smartPrevious)
  const setSmartPrevious = useSettingsStore((s) => s.setSmartPrevious)
  const swipeDirection = useSettingsStore((s) => s.swipeDirection)
  const setSwipeDirection = useSettingsStore((s) => s.setSwipeDirection)

  return (
    <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
      <div>
        <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Playback Behavior</h2>
        <p className="text-xs text-[var(--text-secondary)]">Configure Previous button, swipe gestures and crossfade</p>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)]">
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
            smartPrevious ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${
              smartPrevious ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)]">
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
            swipeDirection === 'reversed' ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${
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
