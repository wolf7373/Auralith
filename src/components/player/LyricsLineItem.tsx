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
    ? 'font-display text-[var(--text-primary)] font-extrabold tracking-[-0.02em] text-[clamp(24px,3.2vw,36px)] leading-[1.12] opacity-100 scale-100 [text-shadow:0_0_28px_var(--aura-1)]'
    : 'bg-[var(--color-primary-tint)] text-[var(--text-primary)] text-[15px] font-bold scale-[1.02] shadow-[inset_0_0_0_1px_var(--aura-1)]'

  const inactiveClasses = isSpotify
    ? 'font-display text-[var(--text-primary)] font-bold tracking-[-0.02em] text-[clamp(20px,2.8vw,30px)] leading-[1.12] opacity-40 hover:opacity-80 transition-opacity'
    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass)] text-[13px]'

  return (
    <div
      ref={lineRef}
      onClick={() => onSeek(line.time)}
      className={`py-2 px-3 rounded-2xl transition-all duration-200 cursor-pointer select-none text-left break-words ${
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

