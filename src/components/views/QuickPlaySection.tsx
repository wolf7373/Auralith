import { useState } from 'react'
import { useQueueStore } from '../../stores/queueStore'
import { Play, Plus, FileAudio, PressScale } from '../ui'
import { SampleTracksList } from './SampleTracksList'
import { fetchAndApplyYouTubeMeta } from '../../services/metadata/youtubeOEmbed'
import type { Track } from '../../types'

function parseYouTubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtube.com')) return url.searchParams.get('v')
    if (url.hostname.includes('youtu.be')) return url.pathname.slice(1).split('?')[0] || null
  } catch {
    // Not a valid URL
  }
  return null
}

interface QuickPlaySectionProps {
  onPlayTrack: (track: Track) => Promise<void>
  playerError: string | null
}

export function QuickPlaySection({ onPlayTrack, playerError }: QuickPlaySectionProps) {
  const [urlInput, setUrlInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const addToQueue = useQueueStore((s) => s.addToQueue)

  const createTrackFromInput = (idToPlay?: string, title?: string, artist?: string): Track | null => {
    const videoId = idToPlay || parseYouTubeId(urlInput)
    if (!videoId) {
      setInputError('Please enter a valid YouTube URL or 11-char ID')
      return null
    }
    return {
      id: `yt-${videoId}-${Date.now()}`,
      title: title || 'Loading title...', artist: artist || 'YouTube Stream',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: 0, sourceType: 'youtube', youtubeVideoId: videoId, createdAt: Date.now(),
    }
  }

  const handleQuickPlay = (idToPlay?: string, title?: string, artist?: string) => {
    setInputError(null)
    const track = createTrackFromInput(idToPlay, title, artist)
    if (!track) return
    if (track.youtubeVideoId && (!title || title === 'Loading title...')) {
      void fetchAndApplyYouTubeMeta(track.id, track.youtubeVideoId)
    }
    onPlayTrack(track).catch((err) => setInputError(err instanceof Error ? err.message : String(err)))
  }

  const handleAddToQueue = (idToPlay?: string, title?: string, artist?: string) => {
    setInputError(null)
    const track = createTrackFromInput(idToPlay, title, artist)
    if (!track) return
    addToQueue(track)
    if (track.youtubeVideoId && (!title || title === 'Loading title...')) {
      void fetchAndApplyYouTubeMeta(track.id, track.youtubeVideoId)
    }
    if (!idToPlay) setUrlInput('')
  }

  const handleLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const track: Track = {
      id: `local-${file.name}-${Date.now()}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'Local Audio',
      duration: 0,
      sourceType: 'local',
      localFile: file,
      createdAt: Date.now(),
    }
    onPlayTrack(track).catch((err) => setInputError(err instanceof Error ? err.message : String(err)))
  }

  const activeError = inputError || playerError

  return (
    <div className="space-y-6">
      <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Quick Play</h2>
          <span className="text-[11px] font-mono text-[var(--warning)] bg-[var(--warning)]/10 px-2 py-0.5 rounded-full">
            TEMPORARY, Phase 4 mein hat jayega
          </span>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuickPlay()}
            placeholder="https://www.youtube.com/watch?v=... or Video ID"
            className="flex-1 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)]"
          />
          <PressScale>
            <button
              type="button"
              onClick={() => handleQuickPlay()}
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[var(--color-primary)] hover:opacity-90 text-[var(--on-accent)] font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play</span>
            </button>
          </PressScale>
          <PressScale>
            <button
              type="button"
              onClick={() => handleAddToQueue()}
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--accent-glow-subtle)] text-[var(--text-primary)] font-medium text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title="Add to queue"
            >
              <Plus className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Queue</span>
            </button>
          </PressScale>
        </div>
        {activeError && <p className="text-xs text-[var(--color-danger)]">{activeError}</p>}
      </section>

      <SampleTracksList
        onPlay={handleQuickPlay}
        onAddToQueue={handleAddToQueue}
      />

      <section className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
        <div>
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">Local Audio Playback</h3>
          <p className="text-[11px] text-[var(--text-secondary)]">MP3, WAV, M4A for background playback</p>
        </div>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer min-h-[44px]">
          <FileAudio className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>Choose File</span>
          <input type="file" accept="audio/*" onChange={handleLocalFile} className="hidden" />
        </label>
      </section>
    </div>
  )
}
