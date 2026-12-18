import { describe, it, expect, beforeEach } from 'vitest'
import { gsap } from 'gsap'
import { FALLBACK_AURA, extractAura, hexToRgb01, rgbToHsl, vividAura } from '../utils/auraPalette'
import { MOODS, stage } from '../stage/stageState'
import { flipMonolith, setAura, setMood, setPlaying } from '../motion/director'
import { moodFor } from '../motion/useStageSync'

const hsl = (hex: string) => {
  const { r, g, b } = hexToRgb01(hex)
  return rgbToHsl([r * 255, g * 255, b * 255])
}
const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

describe('aura palette (UI v2)', () => {
  it('makes three readable, vivid colours that are at least ~24 degrees apart', () => {
    // Three near-identical muddy reds, as a dark single-colour cover gives.
    const aura = vividAura([
      [90, 20, 18],
      [96, 24, 20],
      [88, 18, 22],
    ])
    const parts = aura.map(hsl)
    for (const [, s, l] of parts) {
      expect(l).toBeGreaterThanOrEqual(0.57)
      expect(l).toBeLessThanOrEqual(0.73)
      expect(s).toBeGreaterThanOrEqual(0.55)
    }
    expect(hueGap(parts[0]![0], parts[1]![0])).toBeGreaterThanOrEqual(22)
    expect(hueGap(parts[0]![0], parts[2]![0])).toBeGreaterThanOrEqual(22)
  })

  it('keeps a grey cover silver instead of forcing colour into it', () => {
    const aura = vividAura([
      [120, 120, 122],
      [60, 60, 60],
      [200, 200, 198],
    ])
    for (const [, s] of aura.map(hsl)) expect(s).toBeLessThan(0.15)
  })

  it('falls back to the default aura when there is no cover', async () => {
    expect(await extractAura(null)).toEqual(FALLBACK_AURA)
    expect(await extractAura('')).toEqual(FALLBACK_AURA)
  })
})

describe('motion director (GSAP)', () => {
  beforeEach(() => {
    gsap.globalTimeline.clear()
    stage.monolith.flip = 0
    stage.monolith.flipTarget = 0
  })

  it('rapid Next keeps adding half turns and only one flip tween runs', () => {
    flipMonolith()
    flipMonolith()
    const last = flipMonolith()
    expect(stage.monolith.flipTarget).toBeCloseTo(Math.PI * 3)
    expect(gsap.getTweensOf(stage.monolith).filter((t) => t.isActive() || t.progress() < 1)).toHaveLength(1)
    last.progress(1)
    expect(stage.monolith.flip).toBeCloseTo(Math.PI * 3)
  })

  it('moves the stage to the mood of the screen', () => {
    setMood('search').progress(1)
    expect(stage.mood).toMatchObject(MOODS.search)
    setMood('nowplaying').progress(1)
    expect(stage.mood).toMatchObject(MOODS.nowplaying)
  })

  it('writes the cover colours to the CSS variables and tweens the stage colours', () => {
    const tl = setAura(['#ff0000', '#00ff00', '#0000ff'])
    expect(document.documentElement.style.getPropertyValue('--aura-1')).toBe('#ff0000')
    expect(document.documentElement.style.getPropertyValue('--aura-3')).toBe('#0000ff')
    tl.progress(1)
    expect(stage.aura[1]).toMatchObject({ r: 0, g: 1, b: 0 })
    expect(stage.wave).toBe(0)
  })

  it('slows the aura on pause and brings it back on play', () => {
    setPlaying(false).progress(1)
    expect(stage.playing).toBe(false)
    expect(stage.breath).toBeLessThan(0.5)
    setPlaying(true).progress(1)
    expect(stage.breath).toBe(1)
  })

  it('maps screens to moods (Now Playing sheet wins)', () => {
    expect(moodFor('home', false)).toBe('home')
    expect(moodFor('playlist', false)).toBe('library')
    expect(moodFor('settings', false)).toBe('other')
    expect(moodFor('search', true)).toBe('nowplaying')
  })
})
