import { describe, it, expect } from 'vitest'

// Every component reads its colours from the CSS variables, so the aura and the themes reach everything.
// Black scrims behind modals and sheets (bg-black/NN) are the one allowed exception.
const files = import.meta.glob('../components/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const PALETTE = /\b(?:bg|text|border|ring|from|to|via|fill|stroke|outline|divide)-(?:white|amber|rose|red|blue|emerald|green|purple|yellow|orange|pink|sky|indigo|violet|zinc|gray|slate|neutral|stone|teal|cyan|lime|fuchsia)(?:-\d{2,3})?(?:\/\d+)?\b/g
const HEX = /#[0-9a-fA-F]{3,8}\b/g

describe('components use the theme variables', () => {
  it('found the component files', () => {
    expect(Object.keys(files).length).toBeGreaterThan(100)
  })

  it('no Tailwind palette colours in components', () => {
    const hits = Object.entries(files).flatMap(([path, src]) => (src.match(PALETTE) ?? []).map((m) => `${path}: ${m}`))
    expect(hits).toEqual([])
  })

  it('no hex colours in component class names', () => {
    const hits = Object.entries(files).flatMap(([path, src]) =>
      [...src.matchAll(/className=(?:"[^"]*"|\{`[^`]*`\})/g)].flatMap((m) => (m[0].match(HEX) ?? []).map((h) => `${path}: ${h}`)),
    )
    expect(hits).toEqual([])
  })
})
