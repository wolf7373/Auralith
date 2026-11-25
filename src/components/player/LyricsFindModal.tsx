import { useState, useEffect } from 'react'
import type { Track } from '../../types'
import { searchLrclibCandidates, type LrclibResponse } from '../../services/lyrics/lrclibClient'
import { parseLrc } from '../../services/lyrics/lrcParser'
import { useLyricsStore } from '../../stores/lyricsStore'
import { Search, X, Loader2 } from '../ui'
import { LyricsCandidateItem } from './LyricsCandidateItem'

interface LyricsFindModalProps {
  track: Track
  isOpen: boolean
  onClose: () => void
}

export function LyricsFindModal({ track, isOpen, onClose }: LyricsFindModalProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LrclibResponse[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const applyCustomLyrics = useLyricsStore((s) => s.applyCustomLyrics)

  useEffect(() => {
    if (isOpen) {
      setQuery(`${track.title} ${track.artist}`.trim())
      setResults([])
      setSearched(false)
    }
  }, [isOpen, track.title, track.artist])

  if (!isOpen) return null

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!query.trim()) return
    setIsLoading(true)
    setSearched(true)
    try {
      const candidates = await searchLrclibCandidates(query)
      setResults(candidates)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSelect = (item: LrclibResponse) => {
    const isSynced = Boolean(item.syncedLyrics && item.syncedLyrics.trim().length > 0)
    const lines = isSynced ? parseLrc(item.syncedLyrics!) : []
    const candDur = item.duration
    const durDiff = track.duration && candDur ? Math.abs(track.duration - candDur) : 0

    applyCustomLyrics({
      status: isSynced ? 'synced' : item.plainLyrics ? 'plain' : 'none',
      lines,
      plainText: item.plainLyrics || undefined,
      trackName: item.trackName || item.name,
      artistName: item.artistName,
      duration: item.duration,
      approximate: durDiff > 8,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[var(--z-modal,50)] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Find Lyrics (LRCLIB)</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="p-4 border-b border-[var(--border-subtle)] flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, artist..."
              className="w-full pl-9 pr-3 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="px-4 py-2 bg-[var(--color-primary)] text-[var(--text-inverse)] rounded-xl text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-0">
          {isLoading && (
            <div className="flex items-center justify-center py-10 text-[var(--text-muted)] text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--color-primary)]" />
              Searching LRCLIB database...
            </div>
          )}
          {!isLoading && searched && results.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">
              No lyric matches found on LRCLIB. Try searching with just the song title.
            </p>
          )}
          {!isLoading &&
            results.map((item, idx) => (
              <LyricsCandidateItem
                key={`${item.id || idx}`}
                item={item}
                onSelect={handleSelect}
              />
            ))}
        </div>
      </div>
    </div>
  )
}
