export type DetectedScript =
  | 'devanagari'
  | 'gurmukhi'
  | 'shahmukhi'
  | 'tamil'
  | 'telugu'
  | 'malayalam'
  | 'kannada'
  | 'bengali'
  | 'latin'
  | 'unknown'

export interface ScriptDetectionResult {
  script: DetectedScript
  displayName: string
  defaultDisplay: 'original' | 'roman'
  canTransliterate: boolean
  counts: Record<string, number>
}

const SCRIPT_RANGES: Record<Exclude<DetectedScript, 'latin' | 'unknown'>, RegExp> = {
  devanagari: /[\u0900-\u097F]/,
  gurmukhi: /[\u0A00-\u0A7F]/,
  shahmukhi: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/,
  bengali: /[\u0980-\u09FF]/,
  tamil: /[\u0B80-\u0BFF]/,
  telugu: /[\u0C00-\u0C7F]/,
  kannada: /[\u0C80-\u0CFF]/,
  malayalam: /[\u0D00-\u0D7F]/,
}

const SCRIPT_NAMES: Record<DetectedScript, string> = {
  devanagari: 'Devanagari (Hindi/Marathi)',
  gurmukhi: 'Gurmukhi (Punjabi)',
  shahmukhi: 'Shahmukhi / Urdu',
  bengali: 'Bengali',
  tamil: 'Tamil',
  telugu: 'Telugu',
  kannada: 'Kannada',
  malayalam: 'Malayalam',
  latin: 'Latin / English',
  unknown: 'Unknown',
}

export function detectLyricsScript(text: string): ScriptDetectionResult {
  if (!text || !text.trim()) {
    return {
      script: 'unknown',
      displayName: SCRIPT_NAMES.unknown,
      defaultDisplay: 'original',
      canTransliterate: false,
      counts: {},
    }
  }

  const counts: Record<string, number> = {
    devanagari: 0, gurmukhi: 0, shahmukhi: 0, bengali: 0,
    tamil: 0, telugu: 0, kannada: 0, malayalam: 0, latin: 0,
  }

  for (const ch of text) {
    if (/[a-zA-Z]/.test(ch)) {
      counts.latin!++
      continue
    }
    for (const [script, regex] of Object.entries(SCRIPT_RANGES)) {
      if (regex.test(ch)) {
        counts[script]!++
        break
      }
    }
  }

  let maxNonLatin = 0
  let dominantNonLatin: DetectedScript = 'unknown'
  for (const [script, cnt] of Object.entries(counts)) {
    if (script !== 'latin' && cnt > maxNonLatin) {
      maxNonLatin = cnt
      dominantNonLatin = script as DetectedScript
    }
  }

  let finalScript: DetectedScript = 'latin'
  if (maxNonLatin >= 3) finalScript = dominantNonLatin
  else if (counts.latin! > 0) finalScript = 'latin'
  else if (maxNonLatin > 0) finalScript = dominantNonLatin
  else finalScript = 'unknown'

  // Defaults: Devanagari, Latin & Shahmukhi = Original, all other Indic scripts = Roman
  const defaultDisplay: 'original' | 'roman' =
    finalScript === 'devanagari' || finalScript === 'latin' || finalScript === 'shahmukhi'
      ? 'original'
      : 'roman'
  const canTransliterate =
    finalScript !== 'shahmukhi' && finalScript !== 'unknown' && finalScript !== 'latin'

  return {
    script: finalScript,
    displayName: SCRIPT_NAMES[finalScript],
    defaultDisplay,
    canTransliterate,
    counts,
  }
}

const LATIN_TO_DEVA_MAP: Record<string, string> = {
  kh: 'ख', gh: 'घ', chh: 'छ', jh: 'झ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ', sh: 'श',
  k: 'क', g: 'ग', ch: 'च', j: 'ज', t: 'त', d: 'द', n: 'न', p: 'प', f: 'फ',
  b: 'ब', m: 'म', y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व', s: 'स', h: 'ह',
}

function latinSegmentToDevanagari(latin: string): string {
  let res = ''
  let i = 0
  const lower = latin.toLowerCase()
  while (i < lower.length) {
    const two = lower.slice(i, i + 2)
    const one = lower[i] || ''
    if (LATIN_TO_DEVA_MAP[two]) {
      res += LATIN_TO_DEVA_MAP[two]
      i += 2
      if (lower.slice(i, i + 2) === 'aa') { res += 'ा'; i += 2 }
      else if (lower.slice(i, i + 2) === 'ee') { res += 'ी'; i += 2 }
      else if (lower.slice(i, i + 2) === 'oo') { res += 'ू'; i += 2 }
      else if (lower[i] === 'a') { res += 'ा'; i++ }
      else if (lower[i] === 'i') { res += 'ि'; i++ }
      else if (lower[i] === 'u') { res += 'ु'; i++ }
      else if (lower[i] === 'e') { res += 'े'; i++ }
      else if (lower[i] === 'o') { res += 'ो'; i++ }
    } else if (LATIN_TO_DEVA_MAP[one]) {
      res += LATIN_TO_DEVA_MAP[one]
      i++
      if (lower.slice(i, i + 2) === 'aa') { res += 'ा'; i += 2 }
      else if (lower.slice(i, i + 2) === 'ee') { res += 'ी'; i += 2 }
      else if (lower.slice(i, i + 2) === 'oo') { res += 'ू'; i += 2 }
      else if (lower[i] === 'a') { res += 'ा'; i++ }
      else if (lower[i] === 'i') { res += 'ि'; i++ }
      else if (lower[i] === 'u') { res += 'ु'; i++ }
      else if (lower[i] === 'e') { res += 'े'; i++ }
      else if (lower[i] === 'o') { res += 'ो'; i++ }
    } else if (lower[i] === 'a') {
      res += 'ा'
      i++
    } else {
      i++
    }
  }
  return res
}

function cleanMixedWord(word: string): string {
  const hasDeva = /[\u0900-\u097F]/.test(word)
  const hasLatin = /[a-zA-Z]/.test(word)
  if (!hasDeva || !hasLatin) return word

  const devaCount = (word.match(/[\u0900-\u097F]/g) || []).length
  const latinCount = (word.match(/[a-zA-Z]/g) || []).length

  if (devaCount >= latinCount) {
    return word.replace(/[a-zA-Z]+/g, (m) => latinSegmentToDevanagari(m))
  }
  return word.replace(/[\u0900-\u097F]+/g, '')
}

export function cleanMixedScriptLine(text: string): string {
  if (!text) return text
  let cleaned = text
  const hasShahmukhi = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(cleaned)
  const hasOther = /[\u0900-\u0D7F]|[a-zA-Z]/.test(cleaned)

  if (hasShahmukhi && hasOther) {
    cleaned = cleaned
      .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }

  return cleaned
    .split(/(\s+)/)
    .map((token) => cleanMixedWord(token))
    .join('')
}

export function resolveEffectiveScriptView(
  detectedScript: DetectedScript,
  settingsMode: 'auto' | 'original' | 'roman' = 'auto',
  scriptOverrides?: Record<string, 'original' | 'roman'>
): 'original' | 'roman' {
  if (detectedScript === 'latin' || detectedScript === 'unknown' || detectedScript === 'shahmukhi') {
    return 'original'
  }
  if (scriptOverrides && scriptOverrides[detectedScript]) return scriptOverrides[detectedScript]!
  if (settingsMode === 'original') return 'original'
  if (settingsMode === 'roman') return 'roman'
  return detectedScript === 'devanagari' ? 'original' : 'roman'
}
