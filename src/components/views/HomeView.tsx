import { useState } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { Play, AlertCircle, FileAudio, StaggerContainer, StaggerItem, HoverLift, PressScale } from '../ui'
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
    // Not URL
  }
  return null
}

const DEMO_TILES: { id: string; title: string; artist: string; ytId: string }[] = [
  { id: 'gotye', title: 'Somebody That I Used To Know', artist: 'Gotye ft. Kimbra', ytId: '8UVNT4wvIGY' },
  { id: 'astley', title: 'Never Gonna Give You Up', artist: 'Rick Astley', ytId: 'dQw4w9WgXcQ' },
  { id: 'synth', title: 'Resonance', artist: 'HOME', ytId: '8GW6sLrK40k' },
]

export function HomeView() {
  const [urlInput, setUrlInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const playerError = usePlayerStore((s) => s.errorMessage)

  const handleQuickPlay = (idToPlay?: string, title?: string, artist?: string) => {
    setInputError(null)
    const videoId = idToPlay || parseYouTubeId(urlInput)
    if (!videoId) {
      setInputError('Please enter a valid YouTube URL (watch?v= or youtu.be/) or 11-char ID')
      return
    }

    const track: Track = {
      id: `yt-${videoId}-${Date.now()}`,
      title: title || `YouTube: ${videoId}`,
      artist: artist || 'YouTube Stream',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: 0,
      sourceType: 'youtube',
      youtubeVideoId: videoId,
      createdAt: Date.now(),
    }
    playTrack(track).catch((err) => {
      setInputError(err instanceof Error ? err.message : String(err))
    })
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
    playTrack(track).catch((err) => {
      setInputError(err instanceof Error ? err.message : String(err))
    })
  }

  const activeError = inputError || playerError

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-amber-200 text-xs">
        <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Note:</strong> Chrome/Safari par screen lock hone par YouTube gaana ruk sakta hai. Background playback ke liye Firefox/Brave ya local audio use karo.
        </p>
      </div>

      <section className="p-5 rounded-xl bg-neutral-900/60 border border-white/10 backdrop-blur-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Quick Play</h2>
          <span className="text-[11px] font-mono text-amber-400/90 bg-amber-400/10 px-2 py-0.5 rounded">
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
            className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[#7C5CFF]/50"
          />
          <PressScale>
            <button
              type="button"
              onClick={() => handleQuickPlay()}
              className="min-h-[44px] min-w-[44px] px-4 rounded-lg bg-[#7C5CFF] hover:bg-[#6845EF] text-[#F7F7FA] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play</span>
            </button>
          </PressScale>
        </div>
        {activeError && <p className="text-xs text-rose-400">{activeError}</p>}
      </section>

      {/* Sample Tracks */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-200">Sample Tracks</h3>
          <span className="text-[11px] font-mono text-neutral-400 bg-white/5 px-2 py-0.5 rounded">
            SAMPLE (temporary, Phase 4 mein hat jayega)
          </span>
        </div>
        <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEMO_TILES.map((tile, i) => (
            <StaggerItem key={tile.id} index={i}>
              <HoverLift>
                <div
                  onClick={() => handleQuickPlay(tile.ytId, tile.title, tile.artist)}
                  className="p-4 rounded-xl bg-neutral-900/50 hover:bg-neutral-800/60 border border-white/5 cursor-pointer space-y-1 select-none"
                >
                  <p className="text-sm font-medium text-white truncate">{tile.title}</p>
                  <p className="text-xs text-neutral-400 truncate">{tile.artist}</p>
                </div>
              </HoverLift>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </section>

      <section className="p-5 rounded-xl bg-neutral-900/40 border border-white/5 space-y-2">
        <h3 className="text-sm font-semibold text-neutral-200">Local Audio Playback</h3>
        <p className="text-xs text-neutral-400">
          Select an audio file from your device (MP3, WAV, M4A) for lock-screen playback.
        </p>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-medium text-neutral-200 cursor-pointer min-h-[44px]">
          <FileAudio className="w-4 h-4 text-[#7C5CFF]" />
          <span>Choose Audio File</span>
          <input type="file" accept="audio/*" onChange={handleLocalFile} className="hidden" />
        </label>
      </section>
    </div>
  )
}
