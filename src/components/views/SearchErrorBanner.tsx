import { AlertCircle } from '../ui'

interface SearchErrorBannerProps {
  error: string | null
  onRetry: () => void
}

export function SearchErrorBanner({ error, onRetry }: SearchErrorBannerProps) {
  if (!error) return null

  const isUnretryable = /shorts|unsupported|not supported|invalid url|unrecognized url/i.test(error)

  return (
    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-200 text-xs flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
        <span className="break-words">{error}</span>
      </div>
      {!isUnretryable && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium transition-colors cursor-pointer flex-shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  )
}

