import { describe, it, expect, afterEach } from 'vitest'
import { BUDGET, createFrameBudget, isLiteDevice } from '../stage/frameBudget'

const feed = (b: ReturnType<typeof createFrameBudget>, gapMs: number, frames: number, from = 1000) => {
  const out: (number | null)[] = []
  for (let i = 0; i <= frames; i++) out.push(b.tick(from + i * gapMs))
  return out.filter((x) => x !== null)
}

describe('stage frame budget', () => {
  it('keeps the pixel ratio while frames come at 30 fps', () => {
    const b = createFrameBudget(1.25)
    expect(feed(b, 33, BUDGET.window * 3)).toEqual([])
    expect(b.ratio).toBe(1.25)
  })

  it('steps the ratio down one step per slow window, never below the floor', () => {
    const b = createFrameBudget(1.25)
    expect(feed(b, 60, BUDGET.window)).toEqual([1])
    expect(feed(b, 60, BUDGET.window, 1e6)).toEqual([0.75])
    expect(feed(b, 60, BUDGET.window * 2, 2e6)).toEqual([])
    expect(b.ratio).toBe(0.75)
  })

  it('ignores the long gaps of a sleeping or hidden stage', () => {
    const b = createFrameBudget(1.25)
    expect(feed(b, 400, BUDGET.window * 2)).toEqual([])
    expect(b.ratio).toBe(1.25)
  })
})

describe('lite device', () => {
  const nav = navigator as Navigator & { deviceMemory?: number }
  afterEach(() => {
    delete (nav as { deviceMemory?: number }).deviceMemory
  })

  it('is lite at 4 GB or less, not when the browser does not say', () => {
    expect(isLiteDevice()).toBe(false)
    Object.defineProperty(nav, 'deviceMemory', { value: 4, configurable: true })
    expect(isLiteDevice()).toBe(true)
    Object.defineProperty(nav, 'deviceMemory', { value: 8, configurable: true })
    expect(isLiteDevice()).toBe(false)
  })
})
