const HISTORY_KEY = 'again_gain_search_history_v1'
const MAX_HISTORY = 20

export function getSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : []
  } catch {
    return []
  }
}

export function addSearchHistory(query: string): string[] {
  const trimmed = query.trim()
  if (!trimmed) return getSearchHistory()

  // Do not store raw URLs in recent search chips (text queries only)
  if (/^https?:\/\//i.test(trimmed) || /^(www\.)?(youtube\.com|youtu\.be|spotify\.com)/i.test(trimmed)) {
    return getSearchHistory()
  }

  try {
    const current = getSearchHistory()
    const filtered = current.filter((q) => q.toLowerCase() !== trimmed.toLowerCase())
    const updated = [trimmed, ...filtered].slice(0, MAX_HISTORY)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

/** Drops one recent search (case-insensitive) and returns the list that is left. */
export function removeSearchHistory(query: string): string[] {
  const target = query.trim().toLowerCase()
  try {
    const updated = getSearchHistory().filter((q) => q.toLowerCase() !== target)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
    return updated
  } catch {
    return getSearchHistory()
  }
}

export function clearSearchHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch {
    // Ignore storage errors
  }
}

