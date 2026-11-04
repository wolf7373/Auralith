import type { SearchMode } from './types'

export function normalizeQuery(query: string): string {
  if (!query) return ''
  return query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  const row = Array.from({ length: b.length + 1 }, (_, i) => i)

  for (let i = 1; i <= a.length; i++) {
    let prev = i
    for (let j = 1; j <= b.length; j++) {
      const val =
        a[i - 1] === b[j - 1]
          ? row[j - 1]!
          : Math.min(row[j - 1]!, prev, row[j]!) + 1
      row[j - 1] = prev
      prev = val
    }
    row[b.length] = prev
  }

  return row[b.length]!
}

function scoreTokenMatch(queryToken: string, targetWords: string[]): number {
  let best = 0
  for (const word of targetWords) {
    if (word === queryToken) return 10
    if (word.startsWith(queryToken) || queryToken.startsWith(word)) {
      best = Math.max(best, 6)
    }
    const dist = levenshteinDistance(queryToken, word)
    if (dist <= 1) best = Math.max(best, 5)
    else if (dist <= 2 && queryToken.length > 4 && word.length > 4) {
      best = Math.max(best, 3)
    }
  }
  return best
}

const OFFICIAL_VIDEO_BOOST = /\b(official video|music video|official music video|mv)\b/i

export function computeRelevanceScore(
  item: { title: string; artist: string },
  normalizedQuery: string,
  mode: SearchMode = 'videos'
): number {
  const queryTokens = normalizedQuery.split(' ').filter(Boolean)
  if (queryTokens.length === 0) return 0

  const titleWords = normalizeQuery(item.title).split(' ').filter(Boolean)
  const artistWords = normalizeQuery(item.artist).split(' ').filter(Boolean)

  let totalScore = 0
  for (const token of queryTokens) {
    const titleScore = scoreTokenMatch(token, titleWords)
    const artistScore = scoreTokenMatch(token, artistWords)
    totalScore += titleScore * 1.5 + artistScore * 1.0
  }

  if (mode === 'videos' && OFFICIAL_VIDEO_BOOST.test(item.title)) {
    totalScore += 15
  }

  return totalScore
}

export function rerankByRelevance<T extends { title: string; artist: string }>(
  results: T[],
  query: string,
  mode: SearchMode = 'videos'
): T[] {
  const norm = normalizeQuery(query)
  if (!norm) return results

  const scored = results.map((item, index) => ({
    item,
    score: computeRelevanceScore(item, norm, mode),
    index,
  }))

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.index - b.index
  })

  return scored.map((s) => s.item)
}
