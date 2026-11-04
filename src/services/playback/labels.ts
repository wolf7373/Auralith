export const MUSIC_LABELS: readonly string[] = [
  't-series',
  'tseries',
  'zee music company',
  'zeemusiccompany',
  'zee music',
  'sony music india',
  'sonymusicindia',
  'sony music',
  'saregama music',
  'saregama',
  'tips official',
  'tipsofficial',
  'tips',
  'speed records',
  'yrf',
  'eros now music',
  'eros now',
  'think music india',
  'think music',
  'universal music india',
  'universal music',
  'warner music india',
  'warner music',
  'times music',
  'venus',
  'lahari music',
  'aditya music',
  'dharma productions',
  'red chillies entertainment',
  'red chillies',
  'junglee music',
  't-series regional',
] as const

export function isRecognizedLabelOrArtist(channel: string, artist = ''): boolean {
  if (!channel) return false
  const chLower = channel.toLowerCase()
  if (/(^|[._\s-])vevo($|[._\s-])/i.test(chLower) || chLower.endsWith('vevo')) return true

  for (const label of MUSIC_LABELS) {
    if (chLower.includes(label)) return true
  }

  const cleanArt = artist.toLowerCase().replace(/\s*-\s*topic$/i, '').trim()
  if (cleanArt && cleanArt.length > 2 && (chLower.includes(cleanArt) || cleanArt.includes(chLower))) {
    return true
  }

  return false
}

