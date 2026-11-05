import { useEffect } from 'react'
import { useUIStore, type ActiveTab } from '../stores/uiStore'

export interface ParsedRoute {
  tab: ActiveTab
  query: string
}

export function parseHash(hash: string): ParsedRoute {
  const clean = hash.replace(/^#\/?/, '')
  const [pathPart, queryPart] = clean.split('?')
  const params = new URLSearchParams(queryPart || '')

  let tab: ActiveTab = 'home'
  if (pathPart === 'search') tab = 'search'
  else if (pathPart === 'library') tab = 'library'
  else if (pathPart === 'settings') tab = 'settings'
  else if (pathPart === 'studio' || pathPart === 'visualizer') tab = 'visualizer'
  else if (pathPart === 'now-playing') tab = 'now-playing'

  const query = params.get('q') || ''
  // mode= param is intentionally ignored per specification

  return { tab, query }
}

export function buildHash(
  tab: ActiveTab,
  params?: { query?: string }
): string {
  const path = tab === 'visualizer' ? 'studio' : tab
  if (tab === 'search' && params?.query) {
    const sp = new URLSearchParams()
    sp.set('q', params.query)
    return `#/${path}?${sp.toString()}`
  }
  return `#/${path}`
}

export function navigateTo(
  tab: ActiveTab,
  params?: { query?: string }
): void {
  if (typeof window === 'undefined') return
  const newHash = buildHash(tab, params)
  if (window.location.hash !== newHash) {
    window.location.hash = newHash
  }
}

export function useHashSync(): void {
  useEffect(() => {
    const handleHash = () => {
      if (typeof window === 'undefined') return
      const { tab } = parseHash(window.location.hash)
      if (useUIStore.getState().activeTab !== tab) {
        useUIStore.getState().setActiveTab(tab)
      }
    }
    if (window.location.hash) {
      handleHash()
    } else {
      window.location.hash = '#/home'
    }
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])
}
