import type { Track } from '../../types'
import { LyricsFindModal } from './LyricsFindModal'
import { LyricsPasteModal } from './LyricsPasteModal'

interface LyricsModalsWrapperProps {
  currentTrack: Track | null
  isFindModalOpen: boolean
  isPasteModalOpen: boolean
  onCloseFind: () => void
  onClosePaste: () => void
  onConfirmPaste: (text: string) => void
}

export function LyricsModalsWrapper({
  currentTrack,
  isFindModalOpen,
  isPasteModalOpen,
  onCloseFind,
  onClosePaste,
  onConfirmPaste,
}: LyricsModalsWrapperProps) {
  if (!currentTrack) return null

  return (
    <>
      <LyricsFindModal track={currentTrack} isOpen={isFindModalOpen} onClose={onCloseFind} />
      <LyricsPasteModal
        isOpen={isPasteModalOpen}
        onClose={onClosePaste}
        onConfirm={onConfirmPaste}
      />
    </>
  )
}
