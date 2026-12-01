import { describe, it, expect, vi, beforeEach } from 'vitest'

const calls: string[] = []
vi.mock('../motion/director', () => ({
  setAura: (a: string[]) => calls.push(`aura:${a[0]}`),
  setPlaying: (p: boolean) => calls.push(`playing:${p}`),
  setMood: (m: string) => calls.push(`mood:${m}`),
  flipMonolith: () => calls.push('flip'),
  primeFlip: (d: number) => calls.push(`prime:${d}`),
  setMonolith: (s: number) => calls.push(`monolith:${s}`),
  dragMonolith: (a: number, r: boolean) => calls.push(`drag:${a}:${r}`),
  pulse: (p: number) => calls.push(`pulse:${p}`),
}))

import { setAura, setPlaying, setMood, flipMonolith, dragMonolith, pulse } from '../motion/stageMotion'
import { stage } from '../stage/stageState'

describe('lazy motion front (GSAP out of the main bundle)', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it('sets the aura CSS variables and the playing flag at once, before the director loads', () => {
    setAura(['#112233', '#445566', '#778899'])
    setPlaying(true)
    expect(document.documentElement.style.getPropertyValue('--aura-1')).toBe('#112233')
    expect(document.documentElement.style.getPropertyValue('--aura-3')).toBe('#778899')
    expect(stage.playing).toBe(true)
  })

  it('hands every call to the director in the order it was made', async () => {
    setMood('search')
    flipMonolith()
    dragMonolith(0.4)
    dragMonolith(0, true)
    pulse(0.8)
    await vi.waitFor(() => expect(calls).toHaveLength(5))
    expect(calls).toEqual(['mood:search', 'flip', 'drag:0.4:false', 'drag:0:true', 'pulse:0.8'])
  })

  it('once loaded, calls go through in the same tick', async () => {
    setMood('home')
    await vi.waitFor(() => expect(calls).toContain('mood:home'))
    calls.length = 0
    dragMonolith(0.2)
    expect(calls).toEqual(['drag:0.2:false'])
  })
})
