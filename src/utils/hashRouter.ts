import { useEffect } from 'react'
import { useUIStore, type ActiveTab, type LibraryTab } from '../stores/uiStore'

export interface ParsedRoute {
  tab: ActiveTab
  query: string
  playlistId?: string
  libraryTab?: LibraryTab
  focus?: string
}

export function parseHash(hash: string): ParsedRoute {
  const clean = hash.replace(/^#\/?/, '')
  const [pathPart, queryPart] = clean.split('?')
  const params = new URLSearchParams(queryPart || '')

  let tab: ActiveTab = 'home'
  let playlistId: string | undefined

  if (pathPart === 'search') tab = 'search'
  else if (pathPart === 'library') tab = 'library'
  else if (pathPart === 'settings') tab = 'settings'
  else if (pathPart === 'studio' || pathPart === 'visualizer') tab = 'visualizer'
  else if (pathPart === 'now-playing') tab = 'now-playing'
  else if (pathPart && pathPart.startsWith('playlist/')) {
    tab = 'playlist'
    playlistId = pathPart.replace(/^playlist\//, '')
  }

  const query = params.get('q') || ''
  const tabParam = params.get('tab') as LibraryTab | null
  const libraryTab =
    tabParam && ['all', 'playlists', 'liked', 'local', 'history'].includes(tabParam)
      ? tabParam
      : undefined
  const focus = params.get('focus') || undefined

  const result: ParsedRoute = { tab, query }
  if (playlistId) result.playlistId = playlistId
  if (libraryTab) result.libraryTab = libraryTab
  if (focus) result.focus = focus

  return result
}

export function buildHash(
  tab: ActiveTab,
  params?: { query?: string; playlistId?: string; libraryTab?: LibraryTab; focus?: string }
): string {
  if (tab === 'playlist' && params?.playlistId) {
    return `#/playlist/${params.playlistId}`
  }
  const path = tab === 'visualizer' ? 'studio' : tab
  if (tab === 'now-playing' && params?.focus) {
    return `#/now-playing?focus=${encodeURIComponent(params.focus)}`
  }
  if (tab === 'search' && params?.query) {
    const sp = new URLSearchParams()
    sp.set('q', params.query)
    return `#/${path}?${sp.toString()}`
  }
  if (tab === 'library' && params?.libraryTab) {
    return `#/library?tab=${params.libraryTab}`
  }
  return `#/${path}`
}

export function navigateTo(
  tab: ActiveTab,
  params?: { query?: string; playlistId?: string; libraryTab?: LibraryTab; focus?: string },
  options?: { replace?: boolean }
): void {
  if (typeof window === 'undefined') return
  const newHash = buildHash(tab, params)
  if (window.location.hash !== newHash) {
    if (options?.replace) {
      window.history.replaceState(null, '', newHash)
      window.dispatchEvent(new Event('hashchange'))
    } else {
      window.location.hash = newHash
    }
  }
}

export function useHashSync(): void {
  useEffect(() => {
    const handleHash = () => {
      if (typeof window === 'undefined') return
      const { tab, playlistId, libraryTab } = parseHash(window.location.hash)
      const ui = useUIStore.getState()
      if (ui.activeTab !== tab) {
        ui.setActiveTab(tab)
      }
      if (playlistId !== undefined && ui.activePlaylistId !== playlistId) {
        ui.setActivePlaylistId(playlistId)
      }
      if (tab === 'library' && libraryTab && ui.libraryTab !== libraryTab) {
        ui.setLibraryTab(libraryTab)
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
