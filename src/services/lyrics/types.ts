export interface LyricLine {
  time: number // in seconds (e.g. 14.52)
  text: string
}

export type LyricsStatus = 'idle' | 'loading' | 'synced' | 'plain' | 'none' | 'error'
export type LyricsGrade = 'exact' | 'approximate' | 'mismatch'
export type LyricsSource = 'lrclib' | 'captions' | 'pasted'

export interface LyricsData {
  status: 'synced' | 'plain' | 'none'
  lines: LyricLine[]
  plainText?: string
  trackName?: string
  artistName?: string
  duration?: number
  approximate?: boolean
  grade?: LyricsGrade
  source?: LyricsSource
  durationDiff?: number
  captionsLabel?: string
}

