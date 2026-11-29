/** Pairing code format (SPEC G1): 8 symbols from 32 (no 0/O/1/I), shown as XXXX-XXXX. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_TTL_MS = 10 * 60 * 1000

/** Uppercases and drops spaces/dashes; null when it cannot be a valid code. */
export function normalizeCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[\s-]/g, '')
  if (raw.length !== 8) return null
  return [...raw].every((c) => CODE_ALPHABET.includes(c)) ? raw : null
}

export function formatCode(raw: string): string {
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`
}
