import { motion, Disc } from '../ui'
import { LyricsView } from './LyricsView'
import { TrackArtwork } from './TrackArtwork'
import type { Track } from '../../types'

export type NowPlayingTab = 'cover' | 'vinyl' | 'lyrics'

interface NowPlayingVisualProps {
  activeTab: NowPlayingTab
  currentTrack: Track | null
  isPlaying: boolean
}

export function NowPlayingVisual({ activeTab, currentTrack, isPlaying }: NowPlayingVisualProps) {
  return (
    <div className={`flex items-center justify-center flex-shrink-0 relative transition-all duration-300 ${
      activeTab === 'lyrics' ? 'w-full h-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden' : 'w-64 h-64'
    }`}>
      {activeTab === 'cover' && (
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-64 h-64 rounded-[24px] overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] shadow-2xl flex items-center justify-center"
        >
          <TrackArtwork
            key={currentTrack?.id || 'empty'}
            track={currentTrack}
            alt={currentTrack?.title || 'Cover Artwork'}
            iconSize="lg"
            size="hq720"
            className="rounded-[24px]"
          />
        </motion.div>
      )}

      {activeTab === 'vinyl' && (
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="w-64 h-64 rounded-full bg-neutral-950 border-4 border-neutral-800 shadow-2xl flex items-center justify-center animate-[vinyl-spin_20s_linear_infinite] relative"
          style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
        >
          <div className="absolute inset-4 rounded-full border border-neutral-800 pointer-events-none" />
          <div className="absolute inset-8 rounded-full border border-neutral-800 pointer-events-none" />
          <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-neutral-700 bg-[var(--bg-elevated)] flex items-center justify-center">
            {currentTrack ? (
              <TrackArtwork
                key={currentTrack.id}
                track={currentTrack}
                alt={currentTrack.title}
                iconSize="sm"
                className="rounded-full"
              />
            ) : (
              <Disc className="w-8 h-8 text-[var(--accent-primary)]" />
            )}
          </div>
        </motion.div>
      )}

      {activeTab === 'lyrics' && <LyricsView />}
    </div>
  )
}
