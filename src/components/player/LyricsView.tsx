import { useEffect, useState, useMemo } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import { useLyricsStore } from '../../stores/lyricsStore'
import { findActiveLyricIndex, hasNonLatinScript, transliterateToRoman } from '../../services/lyrics'
import { LyricsControls } from './LyricsControls'
import { LyricsLoadingState, LyricsPlainView, LyricsEmptyState } from './LyricsStates'
import { LyricsHeaderBanner } from './LyricsHeaderBanner'
import { LyricsSyncedList } from './LyricsSyncedList'
import { SpotifyLyricsHeader } from './SpotifyLyricsHeader'
import { LyricsModalsWrapper } from './LyricsModalsWrapper'
import { VideoVersionLyricsNotice } from './VideoVersionLyricsNotice'

interface LyricsViewProps {
  showHeader?: boolean
  variant?: 'standard' | 'spotify'
  onToggleFocus?: () => void
  isFocusMode?: boolean
}

export function LyricsView({ showHeader = false, variant = 'standard', onToggleFocus, isFocusMode = false }: LyricsViewProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const { seek, setAudioOnlyForCurrentTrack: setAudioOnly } = usePlayerStore.getState()

  const {
    status, lines, plainText, userOffset, isApproximate, grade, source, durationDiff,
    captionsLabel, scriptPreference, detectedScript, fetchLyricsForTrack, setUserOffset,
    adjustUserOffset, resetUserOffset, setScriptPreference, savePastedLyricsForCurrentTrack,
  } = useLyricsStore()

  const [isAlignMode, setIsAlignMode] = useState(false)
  const [isFindModalOpen, setIsFindModalOpen] = useState(false)
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false)

  useEffect(() => { void fetchLyricsForTrack(currentTrack) }, [currentTrack, fetchLyricsForTrack])

  const hasNonLatin = useMemo(() => {
    return lines.length > 0 ? lines.some((l) => hasNonLatinScript(l.text)) : (plainText ? hasNonLatinScript(plainText) : false)
  }, [lines, plainText])

  const displayLines = useMemo(() => {
    return scriptPreference === 'roman' && hasNonLatin ? lines.map((l) => ({ ...l, text: transliterateToRoman(l.text) })) : lines
  }, [lines, scriptPreference, hasNonLatin])

  const displayPlainText = useMemo(() => {
    return !plainText ? null : (scriptPreference === 'roman' && hasNonLatin ? transliterateToRoman(plainText) : plainText)
  }, [plainText, scriptPreference, hasNonLatin])

  const activeIndex = useMemo(() => findActiveLyricIndex(displayLines, currentTime, userOffset), [displayLines, currentTime, userOffset])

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
      return <LyricsPlainView plainText={displayPlainText} onFindLyrics={currentTrack ? () => setIsFindModalOpen(true) : undefined} />
    }
    if (status === 'none' || (status === 'synced' && displayLines.length === 0)) {
      return (
        <LyricsEmptyState
          onFindLyrics={currentTrack ? () => setIsFindModalOpen(true) : undefined}
          onPasteLyrics={currentTrack ? () => setIsPasteModalOpen(true) : undefined}
          onShowAutoCaptions={currentTrack ? () => { void useLyricsStore.getState().tryAutoCaptionsForCurrentTrack(currentTrack) } : undefined}
        />
      )
    }
    return (
      <>
        {(variant !== 'spotify' || isAlignMode) && (
          <LyricsControls
            offset={userOffset}
            isAlignMode={isAlignMode}
            onToggleAlign={() => setIsAlignMode(!isAlignMode)}
            onAdjust={adjustUserOffset}
            onReset={resetUserOffset}
            onOpenFindModal={() => setIsFindModalOpen(true)}
          />
        )}
        <LyricsSyncedList
          lines={displayLines}
          activeIndex={activeIndex}
          currentTime={currentTime}
          userOffset={userOffset}
          onSeek={handleLineClick}
          variant={variant}
        />
      </>
    )
  }

  const isAutoRoman = Boolean(hasNonLatin && scriptPreference === 'roman')

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 select-none">
      {variant === 'spotify' ? (
        <SpotifyLyricsHeader
          hasNonLatin={hasNonLatin}
          scriptPreference={scriptPreference}
          detectedScript={detectedScript}
          isApproximate={isApproximate}
          durationDiff={durationDiff}
          isAutoRoman={isAutoRoman}
          onToggleScript={() => setScriptPreference(scriptPreference === 'roman' ? 'original' : 'roman')}
          onToggleSync={() => setIsAlignMode(!isAlignMode)}
          onOpenFind={() => setIsFindModalOpen(true)}
          onToggleFocus={onToggleFocus}
          isFocusMode={isFocusMode}
        />
      ) : (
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
      )}
      <VideoVersionLyricsNotice />
      {renderContent()}
      <LyricsModalsWrapper
        currentTrack={currentTrack}
        isFindModalOpen={isFindModalOpen}
        isPasteModalOpen={isPasteModalOpen}
        onCloseFind={() => setIsFindModalOpen(false)}
        onClosePaste={() => setIsPasteModalOpen(false)}
        onConfirmPaste={(text) => savePastedLyricsForCurrentTrack(text)}
      />
    </div>
  )
}
