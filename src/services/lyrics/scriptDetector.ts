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

export function cleanMixedScriptLine(text: string): string {
  if (!text) return text
  // If line contains Shahmukhi/Arabic characters AND (Devanagari or Latin)
  const hasShahmukhi = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
  const hasDevanagariOrLatin = /[\u0900-\u097F]|[a-zA-Z]/.test(text)

  if (hasShahmukhi && hasDevanagariOrLatin) {
    return text
      .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }
  return text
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
