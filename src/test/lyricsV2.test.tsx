import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { LyricsLineItem } from '../components/player/LyricsLineItem'

const line = { time: 12.5, text: 'Kesariya tera ishq hai piya' }

describe('Lyrics v2 lines', () => {
  afterEach(cleanup)

  it('the sung line in the dock is on the aura tint with an aura ring; others are plain', () => {
    const { rerender } = render(<LyricsLineItem line={line} isActive lineDuration={4} elapsedInLine={1} onSeek={() => {}} />)
    const row = screen.getByRole('button')
    expect(row.className).toContain('bg-[var(--color-primary-tint)]')
    expect(row.className).toContain('shadow-[inset_0_0_0_1px_var(--aura-1)]')
    rerender(<LyricsLineItem line={line} isActive={false} lineDuration={4} elapsedInLine={0} onSeek={() => {}} />)
    expect(screen.getByRole('button').className).not.toContain('color-primary-tint')
  })

  it('the full-screen variant uses the display face and no fixed white', () => {
    render(<LyricsLineItem line={line} isActive lineDuration={4} elapsedInLine={1} onSeek={() => {}} variant="spotify" />)
    const row = screen.getByRole('button')
    expect(row.className).toContain('font-display')
    expect(row.className).not.toMatch(/text-white/)
  })

  it('tap and Enter seek to the line start', () => {
    const onSeek = vi.fn()
    render(<LyricsLineItem line={line} isActive={false} lineDuration={4} elapsedInLine={0} onSeek={onSeek} />)
    fireEvent.click(screen.getByRole('button'))
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' })
    expect(onSeek).toHaveBeenNthCalledWith(1, 12.5)
    expect(onSeek).toHaveBeenNthCalledWith(2, 12.5)
  })
})
