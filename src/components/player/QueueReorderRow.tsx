import { Reorder, motion, useDragControls } from '../ui'
import { QueueTrackItem } from './QueueTrackItem'
import type { Track } from '../../types'

interface QueueReorderRowProps {
  track: Track
  onPlay: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove: () => void
}

const SWIPE_REMOVE_PX = 85

/** Reorder.Item + horizontal swipe-to-remove wrapper for Up next rows. */
export function QueueReorderRow({ track, onPlay, onMoveUp, onMoveDown, onRemove }: QueueReorderRowProps) {
  const controls = useDragControls()

  return (
    <Reorder.Item value={track} dragListener={false} dragControls={controls} as="div" className="list-none">
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > SWIPE_REMOVE_PX) onRemove()
        }}
        className="touch-pan-y"
      >
        <QueueTrackItem
          track={track}
          showDragHandle
          onDragHandlePointerDown={(e) => {
            e.preventDefault()
            controls.start(e)
          }}
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onRemove={onRemove}
          onPlay={onPlay}
        />
      </motion.div>
    </Reorder.Item>
  )
}
