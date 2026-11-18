import { usePlayerStore } from './stores/playerStore'
import { useQueueStore } from './stores/queueStore'
import { useSleepStore } from './stores/sleepStore'
import type { Track } from './types'
import './adapters' // Ensure adapters register with adapterRegistry

if (typeof window !== 'undefined') {
  const exposed = {
    playerStore: usePlayerStore,
    queueStore: useQueueStore,
    sleepStore: useSleepStore,
  }
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__AGAIN_GAIN__ = exposed
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__RESONIX__ = exposed
  ;(window as unknown as { __AGAIN_GAIN__: unknown; __RESONIX__: unknown; __AURALITH__: unknown }).__AURALITH__ = exposed
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function log(message: string): void {
  const box = document.getElementById('log-box')
  if (!box) return
  const timestamp = new Date().toLocaleTimeString()
  box.textContent = `[${timestamp}] ${message}\n` + (box.textContent || '')
}

// Elements
const statusBadge = document.getElementById('status-badge')!
const trackTitle = document.getElementById('track-title')!
const trackSource = document.getElementById('track-source')!
const timeDisplay = document.getElementById('time-display')!
const volumeDisplay = document.getElementById('volume-display')!
const seekSlider = document.getElementById('seek-slider') as HTMLInputElement
const volSlider = document.getElementById('vol-slider') as HTMLInputElement
const ytInput = document.getElementById('yt-input') as HTMLInputElement
const localFileInput = document.getElementById('local-file-input') as HTMLInputElement
const queueTextarea = document.getElementById('queue-textarea') as HTMLTextAreaElement
const queuePos = document.getElementById('queue-pos')!

let isDraggingSeek = false

// Subscribe to store updates
usePlayerStore.subscribe((state, prevState) => {
  if (state.status !== prevState.status) {
    statusBadge.textContent = state.status
    log(`State Change: ${prevState.status} -> ${state.status}`)
  }

  if (state.errorMessage && state.errorMessage !== prevState.errorMessage) {
    log(`ERROR: ${state.errorMessage}`)
  }

  if (state.currentTrack !== prevState.currentTrack) {
    trackTitle.textContent = state.currentTrack?.title || 'None'
    trackSource.textContent = state.currentTrack?.sourceType || 'None'
    log(`Track Loaded: ${state.currentTrack?.title || 'None'} (${state.currentTrack?.sourceType})`)
  }

  if (state.currentTime !== prevState.currentTime || state.duration !== prevState.duration) {
    timeDisplay.textContent = `${formatTime(state.currentTime)} / ${formatTime(state.duration)}`
    if (!isDraggingSeek && state.duration > 0) {
      seekSlider.max = String(state.duration)
      seekSlider.value = String(state.currentTime)
    }
  }

  if (state.volume !== prevState.volume || state.isMuted !== prevState.isMuted) {
    const volPct = state.isMuted ? 'Muted' : `${Math.round(state.volume * 100)}%`
    volumeDisplay.textContent = volPct
    volSlider.value = String(state.volume)
  }
})

useQueueStore.subscribe((state) => {
  const total = state.queue.length
  const current = state.currentIndex >= 0 ? state.currentIndex + 1 : 0
  queuePos.textContent = `${current} / ${total}`
})

// Control event handlers
document.getElementById('btn-yt-play')?.addEventListener('click', () => {
  const videoId = ytInput.value.trim()
  if (!videoId) return
  const track: Track = {
    id: `yt-${videoId}-${Date.now()}`,
    title: `YouTube Video: ${videoId}`,
    artist: 'YouTube',
    duration: 0,
    sourceType: 'youtube',
    youtubeVideoId: videoId,
    createdAt: Date.now(),
  }
  log(`Action: Requesting YouTube Track (${videoId})`)
  usePlayerStore.getState().playTrack(track).catch((err) => {
    log(`Play error: ${err.message}`)
  })
})

document.getElementById('btn-toggle-play')?.addEventListener('click', () => {
  const { isPlaying, play, pause } = usePlayerStore.getState()
  if (isPlaying) {
    log('Action: Pause')
    pause()
  } else {
    log('Action: Play')
    play().catch((err) => log(`Play error: ${err.message}`))
  }
})

seekSlider.addEventListener('mousedown', () => { isDraggingSeek = true })
seekSlider.addEventListener('touchstart', () => { isDraggingSeek = true })
seekSlider.addEventListener('change', () => {
  const target = parseFloat(seekSlider.value)
  log(`Action: Seek to ${formatTime(target)}`)
  usePlayerStore.getState().seek(target)
  isDraggingSeek = false
})

document.getElementById('btn-seek-15s')?.addEventListener('click', () => {
  const { duration, seek } = usePlayerStore.getState()
  if (duration > 15) {
    const target = duration - 15
    log(`Action: Seek to last 15s (${formatTime(target)})`)
    seek(target)
  } else {
    log('Action: Track too short for last 15s seek')
  }
})

volSlider.addEventListener('input', () => {
  const val = parseFloat(volSlider.value)
  usePlayerStore.getState().setVolume(val)
})

document.getElementById('btn-mute')?.addEventListener('click', () => {
  log('Action: Toggle Mute')
  usePlayerStore.getState().toggleMute()
})

document.getElementById('btn-play-local')?.addEventListener('click', () => {
  const file = localFileInput.files?.[0]
  if (!file) {
    log('Please select a local audio file first!')
    return
  }
  const track: Track = {
    id: `local-${file.name}-${Date.now()}`,
    title: file.name,
    artist: 'Local Device',
    duration: 0,
    sourceType: 'local',
    localFile: file,
    createdAt: Date.now(),
  }
  log(`Action: Playing Local File (${file.name})`)
  usePlayerStore.getState().playTrack(track).catch((err) => {
    log(`Local play error: ${err.message}`)
  })
})

document.getElementById('btn-load-queue')?.addEventListener('click', () => {
  const lines = queueTextarea.value.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return

  const tracks: Track[] = lines.map((id, idx) => ({
    id: `queue-${id}-${idx}`,
    title: `Queue Track ${idx + 1}: ${id}`,
    artist: 'YouTube Queue',
    duration: 0,
    sourceType: 'youtube',
    youtubeVideoId: id,
    createdAt: Date.now(),
  }))

  log(`Action: Loaded ${tracks.length} tracks into queue`)
  useQueueStore.getState().setQueue(tracks)
  const first = tracks[0]
  if (first) {
    usePlayerStore.getState().playTrack(first).catch((err) => {
      log(`Queue play error: ${err.message}`)
    })
  }
})

document.getElementById('btn-next-track')?.addEventListener('click', () => {
  const nextTrack = useQueueStore.getState().next()
  if (nextTrack) {
    log(`Action: Skip to next track (${nextTrack.title})`)
    usePlayerStore.getState().playTrack(nextTrack).catch((err) => {
      log(`Skip error: ${err.message}`)
    })
  } else {
    log('Queue is at end, no next track available')
  }
})

document.getElementById('btn-clear-log')?.addEventListener('click', () => {
  const box = document.getElementById('log-box')
  if (box) box.textContent = ''
})

log('Harness Initialized. Ready for playback test.')
