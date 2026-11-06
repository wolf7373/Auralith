export function cleanTrackTitle(rawTitle: string): string {
  if (!rawTitle) return ''
  return rawTitle
    .replace(/\s*\([^)]*(?:from|film|movie|album|feat|ft|ost|soundtrack)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*\]/gi, '')
    .replace(/\s*\((?:official|audio|video|lyric|lyrics|full)\s*[^)]*\)/gi, '')
    .replace(/\s*(?:feat\.?|ft\.?)\s+.*/gi, '')
    .trim()
}

export function cleanArtistName(rawArtist: string): string {
  if (!rawArtist) return ''
  return rawArtist.replace(/\s*-\s*Topic$/i, '').trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const la = a.length
  const lb = b.length
  if (la === 0) return lb
  if (lb === 0) return la
  const row: number[] = Array.from({ length: lb + 1 }, (_, i) => i)
  for (let i = 1; i <= la; i++) {
    let prev = row[0] ?? 0
    row[0] = i
    for (let j = 1; j <= lb; j++) {
      const temp = row[j] ?? 0
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min((row[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, prev + cost)
      prev = temp
    }
  }
  return row[lb] ?? 0
}

