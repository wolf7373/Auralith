import { useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { Play, AlertCircle, FileAudio } from '../ui'
import type { Track } from '../../types'

function parseYouTubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed

  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtube.com')) {
      return url.searchParams.get('v')
    }
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.slice(1).split('?')[0] || null
    }
  } catch {
    // Not a full URL
  }
  return null
}

export function HomeView() {
  const [urlInput, setUrlInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const handleQuickPlay = () => {
    setInputError(null)
    const videoId = parseYouTubeId(urlInput)
    if (!videoId) {
      setInputError('Please enter a valid YouTube URL (watch?v= or youtu.be/) or 11-char ID')
      return
    }

    const track: Track = {
      id: `yt-${videoId}-${Date.now()}`,
      title: `YouTube Video: ${videoId}`,
      artist: 'YouTube',
      duration: 0,
      sourceType: 'youtube',
      youtubeVideoId: videoId,
      createdAt: Date.now(),
    }
    playTrack(track).catch(() => {})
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
    playTrack(track).catch(() => {})
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Mobile Playback Note from SPEC.md */}
      <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-amber-200 text-xs">
        <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Note:</strong> Chrome/Safari par screen lock hone par YouTube gaana ruk sakta hai. Background playback ke liye Firefox/Brave ya local audio use karo.
        </p>
      </div>

      {/* Temporary Quick Play Box */}
      <section className="p-5 rounded-xl bg-neutral-900/60 border border-white/10 backdrop-blur-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Quick Play</h2>
          <span className="text-[11px] font-mono text-amber-400/90 bg-amber-400/10 px-2 py-0.5 rounded">
            TEMPORARY, Phase 4 mein hat jayega
          </span>
        </div>
        <p className="text-xs text-neutral-400">
          Paste a YouTube URL or Video ID to test the playback engine.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuickPlay()}
            placeholder="https://www.youtube.com/watch?v=... or Video ID"
            className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500/50"
          />
          <button
            type="button"
            onClick={handleQuickPlay}
            className="min-h-[44px] min-w-[44px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-neutral-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play</span>
          </button>
        </div>
        {inputError && <p className="text-xs text-rose-400">{inputError}</p>}
      </section>

      {/* Local File Play Option */}
      <section className="p-5 rounded-xl bg-neutral-900/40 border border-white/5 space-y-2">
        <h3 className="text-sm font-semibold text-neutral-200">Local Audio Playback</h3>
        <p className="text-xs text-neutral-400">
          Select an audio file from your device (MP3, WAV, M4A) for lock-screen playback.
        </p>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-neutral-200 cursor-pointer min-h-[44px]">
          <FileAudio className="w-4 h-4 text-emerald-400" />
          <span>Choose Audio File</span>
          <input type="file" accept="audio/*" onChange={handleLocalFile} className="hidden" />
        </label>
      </section>
    </div>
  )
}

