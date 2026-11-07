import { useState, useEffect } from 'react'
import {
  getPlaybackLogs,
  clearPlaybackLogs,
  exportPlaybackLogsText,
} from '../../services/debug/playbackLog'
import { Toast } from '../ui/Toast'

export function SettingsDebugLogSection() {
  const [logCount, setLogCount] = useState(0)

  useEffect(() => {
    setLogCount(getPlaybackLogs().length)
  }, [])

  const handleCopy = async () => {
    const text = exportPlaybackLogsText()
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        Toast.success('Debug log copied to clipboard')
      } else {
        Toast.error('Clipboard access not available')
      }
    } catch {
      Toast.error('Failed to copy debug log')
    }
  }

  const handleDownload = () => {
    const text = exportPlaybackLogsText()
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `playback-debug-log-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      Toast.success('Downloaded debug log .txt')
    } catch {
      Toast.error('Failed to download debug log')
    }
  }

  const handleClear = () => {
    clearPlaybackLogs()
    setLogCount(0)
    Toast.info('Playback debug log cleared')
  }

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Playback Debug Log</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Detailed playback events ({logCount} / 200 events recorded)
          </p>
        </div>
        <button
          type="button"
          onClick={handleClear}
          disabled={logCount === 0}
          className="text-xs px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Clear
        </button>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleCopy}
          disabled={logCount === 0}
          className="flex-1 py-2 px-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--color-primary)]/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors text-center"
        >
          Copy Log
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={logCount === 0}
          className="flex-1 py-2 px-3 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--color-primary)]/40 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--accent-glow)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors text-center"
        >
          Download .txt
        </button>
      </div>
    </section>
  )
}

