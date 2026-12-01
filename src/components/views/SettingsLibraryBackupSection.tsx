import { useRef } from 'react'
import { Download, Upload, ShieldCheck, Toast, PressScale } from '../ui'
import { useLibraryStore } from '../../stores/libraryStore'
import { APP_NAME } from '../../config/app'

export function SettingsLibraryBackupSection() {
  const exportLibraryJson = useLibraryStore((s) => s.exportLibraryJson)
  const importLibraryJson = useLibraryStore((s) => s.importLibraryJson)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleExport = () => {
    try {
      const json = exportLibraryJson()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${APP_NAME.toLowerCase()}-library-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      Toast.success('Library backup exported')
    } catch {
      Toast.error('Failed to export library backup')
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      if (!content) return
      const res = importLibraryJson(content)
      if (res.success) {
        Toast.success(
          `Imported successfully: ${res.mergedPlaylists} playlists, ${res.mergedLikes} likes merged`
        )
      } else {
        Toast.error(res.error || 'Failed to import library')
      }
    }
    reader.onerror = () => Toast.error('Could not read backup file')
    reader.readAsText(file)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="p-5 md:p-6 rounded-[28px] glass space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.01em] text-[var(--text-primary)]">Library Backup & Restore</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Export or import your playlists, liked tracks, and listening history as JSON.
          </p>
        </div>
        <ShieldCheck className="w-5 h-5 text-[var(--color-primary)] flex-shrink-0" />
      </div>

      <div className="p-3 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
        <strong>Note:</strong> Audio file blobs remain stored locally in your device&apos;s IndexedDB vault and are not included in the export file.
      </div>

      <div className="flex items-center gap-2.5 pt-1">
        <PressScale>
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-full bg-[var(--text-primary)] text-[var(--on-accent)] shadow-[0_0_22px_-6px_var(--aura-1)] text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-sm hover:brightness-110"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export library (JSON)</span>
          </button>
        </PressScale>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <PressScale>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-2xl bg-[var(--bg-glass)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-2 cursor-pointer hover:border-[var(--border-hover)] transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Import library</span>
          </button>
        </PressScale>
      </div>
    </div>
  )
}

