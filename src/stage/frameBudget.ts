/**
 * Watches the gaps between drawn frames. The stage aims for 30 fps; when the usual gap over a window stays well above
 * that (the phone can't keep up), it asks for a lower pixel ratio, one step at a time, down to a floor. Gaps from
 * sleeping or a hidden tab are ignored, so only real drawing counts.
 */
export const BUDGET = { window: 60, slowGapMs: 45, ignoreGapMs: 250, step: 0.25, floor: 0.75 }

export function createFrameBudget(startRatio: number) {
  let ratio = startRatio
  let lastAt = 0
  const gaps: number[] = []
  return {
    get ratio() {
      return ratio
    },
    /** Call once per drawn frame. Returns the new pixel ratio when it should drop, otherwise null. */
    tick(now: number): number | null {
      const gap = lastAt ? now - lastAt : 0
      lastAt = now
      if (gap <= 0 || gap > BUDGET.ignoreGapMs) return null
      gaps.push(gap)
      if (gaps.length < BUDGET.window) return null
      const median = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]!
      gaps.length = 0
      if (median <= BUDGET.slowGapMs || ratio <= BUDGET.floor) return null
      ratio = Math.max(BUDGET.floor, ratio - BUDGET.step)
      return ratio
    },
  }
}

/** Phones with little memory start lighter: fewer specks and a lower pixel ratio (the 3D stage still runs). */
export function isLiteDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return typeof mem === 'number' && mem <= 4
}
