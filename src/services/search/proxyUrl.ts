/**
 * In browser development mode, routes third-party API requests through the Vite
 * dev server proxy (`/api/search-proxy?target=...`) to avoid browser CORS blocks.
 * In Node / Vitest test environments, calls upstream directly.
 */
export function proxifyUrl(url: string): string {
  if (
    typeof window !== 'undefined' &&
    (typeof process === 'undefined' || !process.env?.VITEST)
  ) {
    return `/api/search-proxy?target=${encodeURIComponent(url)}`
  }
  return url
}

