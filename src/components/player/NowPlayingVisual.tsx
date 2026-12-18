import { lazy, Suspense } from 'react'
import { motion, Disc } from '../ui'
import { TrackArtwork } from './TrackArtwork'
import type { Track } from '../../types'

const LyricsView = lazy(() => import('./LyricsView').then((m) => ({ default: m.LyricsView })))

export type NowPlayingTab = 'video' | 'cover' | 'vinyl' | 'lyrics'

interface NowPlayingVisualProps {
  activeTab: NowPlayingTab
  currentTrack: Track | null
  isPlaying: boolean
}

export function NowPlayingVisual({ activeTab, currentTrack, isPlaying }: NowPlayingVisualProps) {
  return (
    <div className={`w-full flex items-center justify-center flex-shrink-0 relative transition-all duration-300 ${
      activeTab === 'lyrics' ? 'h-72 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden' : 'aspect-video max-h-64'
    }`}>
      {activeTab === 'video' && (
        <div
          id="video-nowplaying-anchor"
          className="w-full h-full rounded-2xl overflow-hidden bg-[var(--bg-base)] border border-[var(--border-subtle)] shadow-xl relative"
        />
      )}

      {activeTab === 'cover' && (
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-full h-full rounded-2xl overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-2xl relative flex items-center justify-center"
        >
          {currentTrack?.thumbnailUrl && (
            <img
              src={currentTrack.thumbnailUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-125 pointer-events-none"
            />
          )}
          <TrackArtwork
            key={currentTrack?.id || 'empty'}
            track={currentTrack}
            alt={currentTrack?.title || 'Cover Artwork'}
            iconSize="lg"
            className="relative z-10 max-w-full max-h-full object-contain"
          />
        </motion.div>
      )}

      {activeTab === 'vinyl' && (
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-48 h-48 rounded-full bg-[var(--bg-base)] border-4 border-[var(--border-subtle)] shadow-2xl flex items-center justify-center animate-[vinyl-spin_20s_linear_infinite] relative"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          <div className="absolute inset-3 rounded-full border border-[var(--border-subtle)] pointer-events-none" />
          <div className="absolute inset-6 rounded-full border border-[var(--border-subtle)] pointer-events-none" />
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[var(--border-hover)] bg-[var(--bg-elevated)] flex items-center justify-center">
            {currentTrack ? (
              <TrackArtwork
                key={currentTrack.id}
                track={currentTrack}
                alt={currentTrack.title}
                iconSize="sm"
                className="rounded-full"
              />
            ) : (
              <Disc className="w-6 h-6 text-[var(--accent-primary)]" />
            )}
          </div>
        </motion.div>
      )}

      {activeTab === 'lyrics' && (
        <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-muted)] animate-pulse">Loading lyrics...</div>}>
          <LyricsView />
        </Suspense>
      )}
    </div>
  )
}
