import { useEffect } from 'react'

/**
 * Left / right arrow keys skip to the previous / next song. Not while typing, not on a slider (the seek bar), not with
 * a modifier (Alt+Left is browser Back), and not when something else already handled the key (the Library piles).
 */
export function useArrowKeySkip(onPrevious: () => void, onNext: () => void) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable || t.closest?.('[role="slider"]'))) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onPrevious()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onNext, onPrevious])
}
