import { useState } from 'react'

interface LyricsPasteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (text: string) => void
}

export function LyricsPasteModal({ isOpen, onClose, onConfirm }: LyricsPasteModalProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) {
      setError('Please paste plain lyrics or LRC formatted text')
      return
    }
    setError(null)
    onConfirm(trimmed)
    setText('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal,50)] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-lyrics-title"
    >
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-2xl space-y-4">
        <div>
          <h3 id="paste-lyrics-title" className="text-sm font-semibold text-[var(--text-primary)]">
            Paste Lyrics (Plain text or LRC)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Paste plain lyrics or synchronized [mm:ss.xx] LRC lines. Saved specifically for this song.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (error) setError(null)
            }}
            placeholder="[00:15.30] Line 1&#10;[00:19.45] Line 2&#10;or plain text..."
            rows={8}
            className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] font-mono resize-none"
            autoFocus
          />

          {error && (
            <p className="text-xs text-[var(--color-error)]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs rounded-xl bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-[var(--color-primary)] text-[var(--text-inverse)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Save Lyrics
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
