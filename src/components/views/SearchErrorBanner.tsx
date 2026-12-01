import { AlertCircle } from '../ui'

interface SearchErrorBannerProps {
  error: string | null
  onRetry: () => void
}

export function SearchErrorBanner({ error, onRetry }: SearchErrorBannerProps) {
  if (!error) return null

  const isUnretryable = /shorts|unsupported|not supported|invalid url|unrecognized url/i.test(error)

  return (
    <div className="p-4 rounded-2xl bg-[var(--error)]/10 border border-[var(--error)]/25 text-[var(--error)] text-sm flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
        <span className="break-words">{error}</span>
      </div>
      {!isUnretryable && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[40px] px-4 rounded-full bg-[var(--error)]/15 hover:bg-[var(--error)]/25 font-semibold transition-colors cursor-pointer flex-shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  )
}

