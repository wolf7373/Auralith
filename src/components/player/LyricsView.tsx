import { useEffect, useState, useMemo } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useLyricsStore } from '../../stores/lyricsStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { findActiveLyricIndex, hasNonLatinScript, transliterateToRoman } from '../../services/lyrics'
import { LyricsControls } from './LyricsControls'
import { LyricsFindModal } from './LyricsFindModal'
import { LyricsPasteModal } from './LyricsPasteModal'
import { LyricsLoadingState, LyricsPlainView, LyricsEmptyState } from './LyricsStates'
import { LyricsHeaderBanner } from './LyricsHeaderBanner'
import { LyricsSyncedList } from './LyricsSyncedList'

export function LyricsView({ showHeader = false }: { showHeader?: boolean }) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const seek = usePlayerStore((s) => s.seek)
  const setAudioOnly = usePlayerStore((s) => s.setAudioOnlyForCurrentTrack)

  const {
    status, lines, plainText, userOffset, isApproximate, grade, source,
    captionsLabel, scriptPreference, fetchLyricsForTrack, setUserOffset,
    adjustUserOffset, resetUserOffset, setScriptPreference, savePastedLyricsForCurrentTrack,
  } = useLyricsStore()

  const [isAlignMode, setIsAlignMode] = useState(false)
  const [isFindModalOpen, setIsFindModalOpen] = useState(false)
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false)

  useEffect(() => {
    void fetchLyricsForTrack(currentTrack)
  }, [currentTrack, fetchLyricsForTrack])

  const hasNonLatin = useMemo(() => {
    if (lines.length > 0) return lines.some((l) => hasNonLatinScript(l.text))
    return plainText ? hasNonLatinScript(plainText) : false
  }, [lines, plainText])

  const displayLines = useMemo(() => {
    if (scriptPreference === 'roman' && hasNonLatin) {
      return lines.map((l) => ({ ...l, text: transliterateToRoman(l.text) }))
    }
    return lines
  }, [lines, scriptPreference, hasNonLatin])

  const displayPlainText = useMemo(() => {
    if (!plainText) return null
    return scriptPreference === 'roman' && hasNonLatin ? transliterateToRoman(plainText) : plainText
  }, [plainText, scriptPreference, hasNonLatin])

  const activeIndex = useMemo(
    () => findActiveLyricIndex(displayLines, currentTime, userOffset),
    [displayLines, currentTime, userOffset]
  )

  const handleLineClick = (lineTime: number) => {
    if (isAlignMode) {
      setUserOffset(lineTime - currentTime)
      setIsAlignMode(false)
    } else {
      seek(Math.max(0, lineTime - userOffset))
    }
  }

  const renderContent = () => {
    if (status === 'loading') return <LyricsLoadingState />
    if (status === 'plain' && displayPlainText) {
      return (
        <LyricsPlainView
          plainText={displayPlainText}
          onFindLyrics={currentTrack ? () => setIsFindModalOpen(true) : undefined}
        />
      )
    }
    if (status === 'none' || (status === 'synced' && displayLines.length === 0)) {
      return (
        <LyricsEmptyState
          onFindLyrics={currentTrack ? () => setIsFindModalOpen(true) : undefined}
          onPasteLyrics={currentTrack ? () => setIsPasteModalOpen(true) : undefined}
          onShowAutoCaptions={
            currentTrack
              ? () => {
                  useSettingsStore.getState().setAllowAutoCaptions(true)
                  void fetchLyricsForTrack(currentTrack)
                }
              : undefined
          }
        />
      )
    }
    return (
      <>
        <LyricsControls
          offset={userOffset}
          isAlignMode={isAlignMode}
          onToggleAlign={() => setIsAlignMode(!isAlignMode)}
          onAdjust={adjustUserOffset}
          onReset={resetUserOffset}
          onOpenFindModal={() => setIsFindModalOpen(true)}
        />
        <LyricsSyncedList
          lines={displayLines}
          activeIndex={activeIndex}
          currentTime={currentTime}
          userOffset={userOffset}
          onSeek={handleLineClick}
        />
      </>
    )
  }

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 select-none">
      <LyricsHeaderBanner
        currentTrack={currentTrack}
        showHeader={showHeader}
        grade={grade}
        source={source}
        captionsLabel={captionsLabel}
        isApproximate={isApproximate}
        hasNonLatin={hasNonLatin}
        scriptPreference={scriptPreference}
        onSelectScriptPreference={setScriptPreference}
        onActivateAlign={() => setIsAlignMode(true)}
        onSwitchToAudio={() => void setAudioOnly()}
      />
      {renderContent()}
      {currentTrack && (
        <>
          <LyricsFindModal track={currentTrack} isOpen={isFindModalOpen} onClose={() => setIsFindModalOpen(false)} />
          <LyricsPasteModal
            isOpen={isPasteModalOpen}
            onClose={() => setIsPasteModalOpen(false)}
            onConfirm={(text) => savePastedLyricsForCurrentTrack(text)}
          />
        </>
      )}
    </div>
  )
}
