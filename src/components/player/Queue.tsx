import { useState } from 'react'
import { useQueueStore } from '../../stores/queueStore'
import { usePlayerStore } from '../../stores/playerStore'
import { cleanArtistName } from '../../utils/cleanArtist'
import { Reorder, toast } from '../ui'
import { QueueTrackItem } from './QueueTrackItem'
import { QueueReorderRow } from './QueueReorderRow'
import { QueueHeader } from './QueueHeader'
import { TrackArtwork } from './TrackArtwork'
import type { Track } from '../../types'

interface QueueProps {
  onSelectTrack?: () => void
}

export function Queue({ onSelectTrack }: QueueProps) {
  const [activeTab, setActiveTab] = useState<'upnext' | 'history'>('upnext')

  const queue = useQueueStore((s) => s.queue)
  const currentIndex = useQueueStore((s) => s.currentIndex)
  const setCurrentIndex = useQueueStore((s) => s.setCurrentIndex)
  const setQueue = useQueueStore((s) => s.setQueue)
  const clearQueue = useQueueStore((s) => s.clearQueue)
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

  const handleRemoveWithUndo = (absIdx: number) => {
    const removed = queue[absIdx]
    if (!removed) return
    removeFromQueue(absIdx)
    toast.info(`Removed "${removed.title}"`, {
      label: 'Undo',
      onClick: () => {
        const state = useQueueStore.getState()
        const next = [...state.queue]
        const insertAt = Math.min(absIdx, next.length)
        next.splice(insertAt, 0, removed)
        const nextCurrent = insertAt <= state.currentIndex ? state.currentIndex + 1 : state.currentIndex
        state.setQueue(next, nextCurrent)
      },
    })
  }

  const handleReorder = (nextUpNext: Track[]) => {
    const prefix = queue.slice(0, currentIndex + 1)
    setQueue([...prefix, ...nextUpNext], currentIndex)
  }

  const upNextTracks = queue.slice(currentIndex + 1)
  const historyTracks = currentIndex > 0 ? queue.slice(0, currentIndex) : []

  return (
    <div className="flex flex-col h-full p-4 select-none min-h-0 space-y-3">
      <QueueHeader queueLength={queue.length} upNextCount={upNextTracks.length} historyCount={historyTracks.length} activeTab={activeTab} onSelectTab={setActiveTab} onClearQueue={clearQueue} />

      {/* Content */}
      <div className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {activeTab === 'upnext' ? (
          <>
            {currentTrack && (
              <div className="space-y-1.5">
                <span className="font-display text-[11px] font-bold tracking-[0.04em] text-[var(--aura-1)]">
                  NOW PLAYING
                </span>
                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--color-primary-tint)] border border-[var(--aura-1)]/50 shadow-[0_16px_40px_-26px_var(--aura-1)]">
                  <div className="w-11 h-11 rounded-xl overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 flex items-center justify-center border border-[var(--border-subtle)]">
                    <TrackArtwork key={currentTrack.id} track={currentTrack} alt={currentTrack.title} iconSize="sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{currentTrack.title}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">{cleanArtistName(currentTrack.artist)}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="font-display text-xs font-bold text-[var(--text-primary)]">Next</span>
              {upNextTracks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">No upcoming tracks in queue</p>
              ) : upNextTracks.length <= 60 ? (
                <Reorder.Group axis="y" values={upNextTracks} onReorder={handleReorder} as="div" className="space-y-1">
                  {upNextTracks.map((track, i) => {
                    const absIdx = currentIndex + 1 + i
                    return (
                      <QueueReorderRow
                        key={track.id}
                        track={track}
                        onMoveUp={i > 0 ? () => moveQueueItem(absIdx, 'up') : undefined}
                        onMoveDown={i < upNextTracks.length - 1 ? () => moveQueueItem(absIdx, 'down') : undefined}
                        onRemove={() => handleRemoveWithUndo(absIdx)}
                        onPlay={() => handlePlayIndex(absIdx)}
                      />
                    )
                  })}
                </Reorder.Group>
              ) : (
                upNextTracks.map((track, i) => {
                  const absIdx = currentIndex + 1 + i
                  return (
                    <QueueTrackItem
                      key={`${track.id}-${absIdx}`}
                      track={track}
                      onMoveUp={i > 0 ? () => moveQueueItem(absIdx, 'up') : undefined}
                      onMoveDown={i < upNextTracks.length - 1 ? () => moveQueueItem(absIdx, 'down') : undefined}
                      onRemove={() => handleRemoveWithUndo(absIdx)}
                      onPlay={() => handlePlayIndex(absIdx)}
                    />
                  )
                })
              )}
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <span className="font-display text-xs font-bold text-[var(--text-primary)]">Played before</span>
            {historyTracks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">No previous tracks played in this session</p>
            ) : (
              historyTracks.map((track, idx) => (
                <QueueTrackItem key={`${track.id}-hist-${idx}`} track={track} onRemove={() => handleRemoveWithUndo(idx)} onPlay={() => handlePlayIndex(idx)} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
