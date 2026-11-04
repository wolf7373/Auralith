export function cleanArtistName(rawArtist?: string | null): string {
  if (!rawArtist) return 'Unknown Artist'
  return rawArtist.replace(/\s*-\s*Topic$/i, '').trim() || 'Unknown Artist'
}

