/**
 * Cleans track titles and artist names for accurate lyrics matching in LRCLIB.
 * Removes common YouTube noise like movie tags, format qualifiers, and featured artists.
 */

export function cleanLyricsTitle(rawTitle: string): string {
  if (!rawTitle) return ''

  return rawTitle
    // Remove (From "Movie/Album") or [From '...']
    .replace(/\s*[([](?:from|film|movie|album|ost|soundtrack)[^()[\]]*[)\]]/gi, '')
    // Remove square brackets like [Official Video], [HD], [4K], etc.
    .replace(/\s*\[[^\]]*\]/gi, '')
    // Remove round parenthesis tags like (Official Music Video), (Audio), (Full Song), (Visualizer), (Lyrics)
    .replace(
      /\s*\([^)]*(?:official|audio|video|full|lyric|lyrics|lyrical|visualizer|remix|hd|4k)[^)]*\)/gi,
      ''
    )
    // Remove trailing feat. / ft.
    .replace(/\s*(?:feat\.?|ft\.?)\s+[^()[\]]+/gi, '')
    // Remove trailing " - Topic"
    .replace(/\s*-\s*Topic$/i, '')
    // Clean up multiple spaces and trailing punctuation
    .replace(/\s+/g, ' ')
    .replace(/^[-\s,:;|]+|[-\s,:;|]+$/g, '')
    .trim()
}

export function cleanLyricsArtist(rawArtist: string): string {
  if (!rawArtist) return ''

  return rawArtist
    // Remove " - Topic"
    .replace(/\s*-\s*Topic$/i, '')
    // Remove "VEVO"
    .replace(/\s*VEVO$/i, '')
    // Remove trailing feat / ft
    .replace(/\s*(?:feat\.?|ft\.?)\s+.*$/i, '')
    // Clean whitespace
    .replace(/\s+/g, ' ')
    .replace(/^[-\s,:;|]+|[-\s,:;|]+$/g, '')
    .trim()
}
