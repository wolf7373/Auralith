import React, { memo, useMemo } from 'react'
import type { LyricLine } from '../../services/lyrics'

interface LyricsLineItemProps {
  line: LyricLine
  isActive: boolean
  lineDuration: number
  elapsedInLine: number
  onSeek: (time: number) => void
  lineRef?: React.Ref<HTMLDivElement>
  variant?: 'standard' | 'spotify'
}

export const LyricsLineItem = memo(function LyricsLineItem({
  line,
  isActive,
  lineDuration,
  elapsedInLine,
  onSeek,
  lineRef,
  variant = 'standard',
}: LyricsLineItemProps) {
  // Approximate word fill progress based on character count
  const words = useMemo(() => line.text.split(/(\s+)/), [line.text])
  const totalChars = useMemo(
    () => line.text.replace(/\s+/g, '').length || 1,
    [line.text]
  )

  const lineProgress = Math.max(0, Math.min(1, elapsedInLine / (lineDuration || 4)))

  let runningCharCount = 0

  const isSpotify = variant === 'spotify'

  const activeClasses = isSpotify
    ? 'text-white font-extrabold text-[clamp(26px,3.4vw,38px)] leading-tight opacity-100 scale-100 drop-shadow-sm'
    : 'bg-[var(--accent-glow-subtle)] text-[var(--text-primary)] text-sm font-semibold scale-[1.02]'

  const inactiveClasses = isSpotify
    ? 'text-white/45 hover:text-white/80 font-bold text-[clamp(22px,3vw,32px)] leading-tight opacity-45 hover:opacity-80 transition-opacity'
    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/5 text-xs'

  return (
    <div
      ref={lineRef}
      onClick={() => onSeek(line.time)}
      className={`py-2 px-3 rounded-2xl transition-all duration-200 cursor-pointer select-none text-left ${
        isActive ? activeClasses : inactiveClasses
      }`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSeek(line.time)
        }
      }}
    >
      {isActive ? (
        <span>
          {words.map((chunk, idx) => {
            if (/^\s+$/.test(chunk)) {
              return <span key={idx}> </span>
            }
            const chunkLen = chunk.length
            const startFraction = runningCharCount / totalChars
            runningCharCount += chunkLen
            const endFraction = runningCharCount / totalChars

            let wordPct = 0
            if (lineProgress >= endFraction) {
              wordPct = 100
            } else if (lineProgress > startFraction) {
              wordPct = Math.round(
                ((lineProgress - startFraction) / (endFraction - startFraction)) * 100
              )
            }

            return (
              <span
                key={idx}
                className="inline-block transition-opacity"
                style={
                  wordPct === 100
                    ? { color: 'var(--text-primary)' }
                    : wordPct === 0
                      ? { color: 'var(--text-secondary)' }
                      : {
                          backgroundImage: `linear-gradient(to right, var(--text-primary) ${wordPct}%, var(--text-secondary) ${wordPct}%)`,
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }
                }
              >
                {chunk}
              </span>
            )
          })}
        </span>
      ) : (
        <span>{line.text}</span>
      )}
    </div>
  )
})

