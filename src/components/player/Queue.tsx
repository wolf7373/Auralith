import { useState } from 'react'
import { useQueueStore } from '../../stores/queueStore'
import { usePlayerStore } from '../../stores/playerStore'
import { cleanArtistName } from '../../utils/cleanArtist'
import { QueueTrackItem } from './QueueTrackItem'
import { QueueHeader } from './QueueHeader'
import { TrackArtwork } from './TrackArtwork'

interface QueueProps {
  onSelectTrack?: () => void
}

export function Queue({ onSelectTrack }: QueueProps) {
  const [activeTab, setActiveTab] = useState<'upnext' | 'history'>('upnext')
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  const queue = useQueueStore((s) => s.queue)
  const currentIndex = useQueueStore((s) => s.currentIndex)
  const setCurrentIndex = useQueueStore((s) => s.setCurrentIndex)
  const clearQueue = useQueueStore((s) => s.clearQueue)
  const reorderQueue = useQueueStore((s) => s.reorderQueue)
  const moveQueueItem = useQueueStore((s) => s.moveQueueItem)
  const removeFromQueue = useQueueStore((s) => s.removeFromQueue)

  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const handlePlayIndex = (idx: number) => {
    setCurrentIndex(idx)
    const track = queue[idx]
    if (track) {
      void playTrack(track)
      onSelectTrack?.()
    }
  }

  const upNextTracks = queue.slice(currentIndex + 1)
  const historyTracks = currentIndex > 0 ? queue.slice(0, currentIndex) : []

  return (
    <div className="flex flex-col h-full p-4 select-none min-h-0 space-y-3">
      <QueueHeader
        queueLength={queue.length}
        upNextCount={upNextTracks.length}
        historyCount={historyTracks.length}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onClearQueue={clearQueue}
      />

      {/* Content */}
      <div className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {activeTab === 'upnext' ? (
          <>
            {currentTrack && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                  NOW PLAYING
                </span>
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--accent-glow-subtle)] border border-[var(--color-primary)]/30">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center border border-[var(--border-subtle)]">
                    <TrackArtwork
                      key={currentTrack.id}
                      track={currentTrack}
                      alt={currentTrack.title}
                      iconSize="sm"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {currentTrack.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {cleanArtistName(currentTrack.artist)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                NEXT
              </span>
              {upNextTracks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] italic py-2">
                  No upcoming tracks in queue
                </p>
              ) : (
                upNextTracks.map((track, i) => {
                  const absIdx = currentIndex + 1 + i
                  return (
                    <QueueTrackItem
                      key={`${track.id}-${absIdx}`}
                      track={track}
                      showDragHandle
                      isDraggable
                      isDragging={draggedIndex === absIdx}
                      onDragStart={() => setDraggedIndex(absIdx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (draggedIndex !== null && draggedIndex !== absIdx) {
                          reorderQueue(draggedIndex, absIdx)
                        }
                        setDraggedIndex(null)
                      }}
                      onDragEnd={() => setDraggedIndex(null)}
                      onMoveUp={i > 0 ? () => moveQueueItem(absIdx, 'up') : undefined}
                      onMoveDown={i < upNextTracks.length - 1 ? () => moveQueueItem(absIdx, 'down') : undefined}
                      onRemove={() => removeFromQueue(absIdx)}
                      onPlay={() => handlePlayIndex(absIdx)}
                    />
                  )
                })
              )}
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              HISTORY
            </span>
            {historyTracks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] italic py-2">
                No previous tracks played in this session
              </p>
            ) : (
              historyTracks.map((track, idx) => (
                <QueueTrackItem
                  key={`${track.id}-hist-${idx}`}
                  track={track}
                  onRemove={() => removeFromQueue(idx)}
                  onPlay={() => handlePlayIndex(idx)}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
