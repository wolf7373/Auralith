import { useState, useEffect, useRef } from 'react'
import {
  getPlaybackLogs,
  clearPlaybackLogs,
  exportPlaybackLogsText,
  subscribePlaybackLog,
  PLAYBACK_LOG_LIMIT,
} from '../../services/debug/playbackLog'
import { useSettingsStore } from '../../stores/settingsStore'
import { Toast } from '../ui'

export function SettingsDebugLogSection() {
  const enabled = useSettingsStore((s) => s.playbackLogEnabled)
  const setEnabled = useSettingsStore((s) => s.setPlaybackLogEnabled)
  const [logCount, setLogCount] = useState(() => getPlaybackLogs().length)
  const [fallbackText, setFallbackText] = useState<string | null>(null)
  const boxRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setLogCount(getPlaybackLogs().length)
    return subscribePlaybackLog(() => setLogCount(getPlaybackLogs().length))
  }, [])

  const handleCopy = async () => {
    const text = exportPlaybackLogsText()
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        setFallbackText(null)
        Toast.success('Playback log copied')
        return
      }
    } catch {
      // Clipboard blocked or unavailable: show selectable fallback box
    }
    setFallbackText(text)
    requestAnimationFrame(() => boxRef.current?.select())
  }

  const handleClear = () => {
    clearPlaybackLogs()
    setFallbackText(null)
    setLogCount(0)
    Toast.info('Playback log cleared')
  }

  return (
    <section className="p-5 md:p-6 rounded-[28px] glass space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Playback log</h2>
          <p className="text-xs text-[var(--text-secondary)]">Records the last {PLAYBACK_LOG_LIMIT} playback events on this tab.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Playback log"
          onClick={() => {
            setEnabled(!enabled)
            setFallbackText(null)
          }}
          className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-0.5 cursor-pointer flex-shrink-0 ${
            enabled ? 'bg-[var(--aura-1)] shadow-[0_0_18px_-4px_var(--aura-1)]' : 'bg-[var(--bg-glass-strong)] border border-[var(--border-hover)]'
          }`}
        >
          <span className={`w-5 h-5 rounded-full bg-[var(--text-primary)] shadow-sm transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {logCount} / {PLAYBACK_LOG_LIMIT} events
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClear}
            disabled={logCount === 0}
            className="min-h-[36px] text-xs px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={logCount === 0}
            className="min-h-[36px] py-1.5 px-3.5 rounded-xl bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Copy log
          </button>
        </div>
      </div>

      {fallbackText !== null && (
        <textarea
          ref={boxRef}
          readOnly
          value={fallbackText}
          rows={6}
          aria-label="Selectable playback log"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full p-2.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)] focus:outline-none focus:border-[var(--color-primary)]"
        />
      )}
    </section>
  )
}
