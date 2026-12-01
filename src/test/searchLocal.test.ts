import { describe, it, expect, beforeEach } from 'vitest'
import { searchLocalTracks } from '../utils/searchLocal'
import { vaultMetaToTrack } from '../stores/libraryTypes'
import type { VaultAudioMetadata } from '../services/vault/vaultDb'
import { addSearchHistory, getSearchHistory, removeSearchHistory } from '../services/search'

const meta = (id: string, name: string, title: string, artist: string): VaultAudioMetadata => ({
  id,
  name,
  size: 1000,
  mime: 'audio/mpeg',
  duration: 200,
  title,
  artist,
  addedAt: 0,
  dedupeKey: id,
})

const vault = [
  meta('1', 'kesariya_live.flac', 'Kesariya', 'Arijit Singh'),
  meta('2', 'track02.mp3', 'Tum Hi Ho', 'Arijit Singh'),
  meta('3', 'Café Café.wav', 'Demo', 'Me'),
]
const tracks = vault.map(vaultMetaToTrack)

describe('searchLocalTracks', () => {
  it('returns every file for an empty query', () => {
    expect(searchLocalTracks('  ', tracks, vault)).toHaveLength(3)
  })

  it('matches title and artist words in any order, case ignored', () => {
    expect(searchLocalTracks('singh TUM', tracks, vault).map((t) => t.title)).toEqual(['Tum Hi Ho'])
    expect(searchLocalTracks('arijit', tracks, vault)).toHaveLength(2)
  })

  it('matches the file name and ignores accents', () => {
    expect(searchLocalTracks('live', tracks, vault).map((t) => t.title)).toEqual(['Kesariya'])
    expect(searchLocalTracks('cafe', tracks, vault).map((t) => t.title)).toEqual(['Demo'])
  })

  it('returns nothing when a word is missing', () => {
    expect(searchLocalTracks('arijit kishore', tracks, vault)).toEqual([])
  })
})

describe('removeSearchHistory', () => {
  beforeEach(() => localStorage.clear())

  it('drops one recent search (case-insensitive) and keeps the rest in order', () => {
    addSearchHistory('kishore kumar')
    addSearchHistory('Arijit Singh')
    addSearchHistory('coke studio')
    expect(removeSearchHistory('arijit singh')).toEqual(['coke studio', 'kishore kumar'])
    expect(getSearchHistory()).toEqual(['coke studio', 'kishore kumar'])
  })
})
