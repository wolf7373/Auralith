/**
 * Application branding & configuration constants.
 */

export const APP_NAME = 'Auralith'
export const APP_REPO = 'auralith'

/**
 * INTERNAL STORAGE KEYS:
 * Name NOT changed to preserve existing user localStorage and IndexedDB data across renames.
 * DO NOT modify these string literals without writing an automated database migration.
 */
export const PRESERVED_STORAGE_KEYS = {
  player: 'again-gain-player',
  queue: 'again-gain-queue',
  settings: 'again-gain-settings',
  library: 'again-gain-library-storage',
  sleep: 'again-gain-sleep',
  lyricsCache: 'again-gain-lyrics-cache-v1',
  lyricsOffsets: 'again-gain-lyrics-offsets-v1',
  lyricsScript: 'again-gain-lyrics-script',
  playbackDebugLog: 'again-gain-playback-debug-log',
  pastedLyrics: 'again-gain-pasted-lyrics',
  videoResolverCache: 'again-gain-video-resolver-cache',
  videoResolverOverrides: 'again-gain-video-resolver-overrides',
  searchInstanceHealth: 'again-gain-search-instance-health',
  searchHistory: 'again_gain_search_history_v1',
  spotifyThumbs: 'again-gain-spotify-thumbs',
  indexedDbVault: 'AgainGain_Vault',
} as const
