import { useState } from 'react'
import { parseLinkUrl } from '../../services/search/linkParser'

interface DockPasteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (videoId: string) => Promise<void>
}

export function DockPasteModal({ isOpen, onClose, onConfirm }: DockPasteModalProps) {
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed) {
      setError('Please enter a YouTube video URL or ID')
      return
    }

    // Direct 11-char ID check
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      setError(null)
      setIsSubmitting(true)
      try {
        await onConfirm(trimmed)
        setInput('')
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to set video override')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    const parseResult = parseLinkUrl(trimmed)
    if (parseResult.type === 'rejected') {
      setError(parseResult.message || 'Link rejected')
      return
    }
    if (parseResult.type === 'playlist') {
      setError('Playlists cannot be used as a video override. Please paste a single video link.')
      return
    }
    if (parseResult.type === 'video' && parseResult.videoId) {
      setError(null)
      setIsSubmitting(true)
      try {
        await onConfirm(parseResult.videoId)
        setInput('')
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to set video override')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    setError('Invalid YouTube link. Please provide a standard watch link or 11-character video ID.')
  }

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal,50)] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-link-title"
    >
      <div className="w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-2xl space-y-4">
        <div>
          <h3 id="paste-link-title" className="text-sm font-semibold text-[var(--text-primary)]">
            Paste YouTube Video Link
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Override the official video for this track with your chosen YouTube video.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              if (error) setError(null)
            }}
            placeholder="https://www.youtube.com/watch?v=... or Video ID"
            className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
            autoFocus
          />

          {error && (
            <p className="text-xs text-[var(--color-error)]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--color-primary)] text-[var(--on-accent)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Setting...' : 'Set Video'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
