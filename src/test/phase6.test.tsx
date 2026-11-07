import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useLibraryStore } from '../stores/libraryStore'
import { usePlayerStore } from '../stores/playerStore'
import {
  saveVaultAudio,
  getVaultAudio,
  deleteVaultAudio,
  listVaultMetadata,
  clearMemVaultForTests,
} from '../services/vault/vaultDb'
import {
  checkTrustGate,
  evaluateCandidate,
  isChannelMatchingArtist,
} from '../services/playback/videoResolver'
import type { Track } from '../types'

describe('Phase 6: Library + Local Vault Test Suite', () => {
  beforeEach(() => {
    clearMemVaultForTests()
    useLibraryStore.setState({
      playlists: [],
      likedTracks: [],
      likedTrackIds: [],
      history: [],
      playCounts: {},
      localVaultMeta: [],
      localTracks: [],
    })
    usePlayerStore.setState({
      currentTrack: null,
      currentTime: 0,
      duration: 0,
      status: 'idle',
      isPlaying: false,
    })
    vi.clearAllMocks()
  })

  // 1. Liked songs toggle, persist & rehydrate, tombstone
  describe('1. Liked Songs Logic', () => {
    const testTrack: Track = {
      id: 'yt-song-1',
      title: 'Tum Hi Ho',
      artist: 'Arijit Singh',
      duration: 262,
      sourceType: 'youtube',
      youtubeVideoId: 'Umqb9KENgmk',
      createdAt: Date.now(),
    }

    it('toggles like: adds track snapshot on first click, tombstones on second, revives on third', () => {
      const store = useLibraryStore.getState()

      // First click: Like
      const liked1 = store.toggleLike(testTrack)
      expect(liked1).toBe(true)
      expect(store.isLiked('yt-song-1')).toBe(true)
      const currentLiked = useLibraryStore.getState().likedTracks
      expect(currentLiked).toHaveLength(1)
      expect(currentLiked[0]?.title).toBe('Tum Hi Ho')
      expect(currentLiked[0]?.deletedAt).toBeUndefined()

      // Second click: Unlike (tombstoned for Phase 7 sync)
      const liked2 = useLibraryStore.getState().toggleLike(testTrack)
      expect(liked2).toBe(false)
      expect(useLibraryStore.getState().isLiked('yt-song-1')).toBe(false)
      const afterUnlike = useLibraryStore.getState().likedTracks
      expect(afterUnlike[0]?.deletedAt).toBeDefined()

      // Third click: Re-like (clears tombstone)
      const liked3 = useLibraryStore.getState().toggleLike(testTrack)
      expect(liked3).toBe(true)
      expect(useLibraryStore.getState().isLiked('yt-song-1')).toBe(true)
      expect(useLibraryStore.getState().likedTracks[0]?.deletedAt).toBeUndefined()
    })

    it('supports liking Spotify pending tracks without pre-resolved video', () => {
      const spotifyPending: Track = {
        id: 'sp_123',
        title: 'Starboy',
        artist: 'The Weeknd',
        duration: 230,
        sourceType: 'youtube',
        createdAt: Date.now(),
      }

      useLibraryStore.getState().toggleLike(spotifyPending)
      expect(useLibraryStore.getState().isLiked('sp_123')).toBe(true)
      const item = useLibraryStore.getState().likedTracks[0]
      expect(item?.youtubeVideoId).toBeUndefined()
      expect(item?.title).toBe('Starboy')
    })
  })

  // 2. Playlists CRUD, Duplicate Prevention, Reorder, Tombstone
  describe('2. Playlist Operations', () => {
    it('creates, renames, and tombstone-deletes a playlist', () => {
      const store = useLibraryStore.getState()
      const pl = store.createPlaylist('Roadtrip Vibes', 'Summer songs')
      expect(pl.id).toMatch(/^pl_/)
      expect(pl.name).toBe('Roadtrip Vibes')

      // Rename
      store.renamePlaylist(pl.id, 'Night Drives')
      const renamed = useLibraryStore.getState().playlists.find((p) => p.id === pl.id)
      expect(renamed?.name).toBe('Night Drives')

      // Delete (tombstone)
      store.deletePlaylist(pl.id)
      const deleted = useLibraryStore.getState().playlists.find((p) => p.id === pl.id)
      expect(deleted?.deletedAt).toBeDefined()
    })

    it('prevents adding duplicate tracks to the same playlist', () => {
      const store = useLibraryStore.getState()
      const pl = store.createPlaylist('Mix')
      const track: Track = {
        id: 't-1',
        title: 'Song 1',
        artist: 'Artist 1',
        duration: 180,
        sourceType: 'youtube',
        createdAt: Date.now(),
      }

      const res1 = store.addTrackToPlaylist(pl.id, track)
      expect(res1.success).toBe(true)
      expect(res1.duplicate).toBeUndefined()

      // Duplicate attempt
      const res2 = store.addTrackToPlaylist(pl.id, track)
      expect(res2.success).toBe(false)
      expect(res2.duplicate).toBe(true)

      const updatedPl = useLibraryStore.getState().playlists.find((p) => p.id === pl.id)
      expect(updatedPl?.trackIds).toHaveLength(1)
    })

    it('reorders tracks inside a playlist', () => {
      const store = useLibraryStore.getState()
      const pl = store.createPlaylist('Order Test')
      const t1 = { id: 't1', title: 'One', artist: 'A', duration: 100, sourceType: 'youtube' as const, createdAt: 1 }
      const t2 = { id: 't2', title: 'Two', artist: 'B', duration: 100, sourceType: 'youtube' as const, createdAt: 2 }
      const t3 = { id: 't3', title: 'Three', artist: 'C', duration: 100, sourceType: 'youtube' as const, createdAt: 3 }

      store.addTrackToPlaylist(pl.id, t1)
      store.addTrackToPlaylist(pl.id, t2)
      store.addTrackToPlaylist(pl.id, t3)

      expect(useLibraryStore.getState().playlists[0]?.trackIds).toEqual(['t1', 't2', 't3'])

      // Move t3 from index 2 to index 0
      store.reorderPlaylistTracks(pl.id, 2, 0)
      expect(useLibraryStore.getState().playlists[0]?.trackIds).toEqual(['t3', 't1', 't2'])
    })
  })

  // 3. History Cap (100) & Deduplication
  describe('3. History & Play Counts', () => {
    it('deduplicates history by track ID and keeps newest on top', () => {
      const store = useLibraryStore.getState()
      const t1 = { id: 'h1', title: 'First', artist: 'A', duration: 100, sourceType: 'youtube' as const, createdAt: 1 }
      const t2 = { id: 'h2', title: 'Second', artist: 'B', duration: 100, sourceType: 'youtube' as const, createdAt: 2 }

      store.addToHistory(t1)
      store.addToHistory(t2)
      expect(useLibraryStore.getState().history[0]?.track.id).toBe('h2')

      // Re-play t1 -> should jump to index 0
      store.addToHistory(t1)
      expect(useLibraryStore.getState().history).toHaveLength(2)
      expect(useLibraryStore.getState().history[0]?.track.id).toBe('h1')
    })

    it('caps history list at maximum 100 tracks', () => {
      const store = useLibraryStore.getState()
      for (let i = 0; i < 110; i++) {
        store.addToHistory({
          id: `track-${i}`,
          title: `Track ${i}`,
          artist: 'Artist',
          duration: 100,
          sourceType: 'youtube',
          createdAt: Date.now(),
        })
      }
      expect(useLibraryStore.getState().history).toHaveLength(100)
      expect(useLibraryStore.getState().history[0]?.track.id).toBe('track-109')
    })

    it('playCount rule: increments only when track plays >= 30 seconds', async () => {
      const track: Track = {
        id: 'playcount-track',
        title: 'Count Me',
        artist: 'Artist',
        duration: 200,
        sourceType: 'youtube',
        createdAt: Date.now(),
      }

      usePlayerStore.setState({ currentTrack: track, currentTime: 10 })
      usePlayerStore.getState().setCurrentTime(15)
      expect(useLibraryStore.getState().playCounts['playcount-track'] || 0).toBe(0)

      // Reaches 30s
      usePlayerStore.getState().setCurrentTime(30)
      await new Promise((r) => setTimeout(r, 10))
      expect(useLibraryStore.getState().playCounts['playcount-track']).toBe(1)

      // Subsequent ticks on same track should NOT re-increment
      usePlayerStore.getState().setCurrentTime(35)
      usePlayerStore.getState().setCurrentTime(40)
      await new Promise((r) => setTimeout(r, 10))
      expect(useLibraryStore.getState().playCounts['playcount-track']).toBe(1)
    })
  })

  // 4. Local Vault (Blob CRUD, Dedupe, Missing blob)
  describe('4. Local Vault (Native IndexedDB Shim / Memory)', () => {
    it('saves audio blob and retrieves it with metadata', async () => {
      const blob = new Blob(['dummy audio content'], { type: 'audio/mpeg' })
      const res = await saveVaultAudio(blob, {
        name: 'test-song.mp3',
        size: blob.size,
        title: 'Test Song',
        artist: 'Test Artist',
        duration: 120,
        lastModified: 1000,
      })

      expect(res.success).toBe(true)
      expect(res.item?.id).toMatch(/^vault_/)

      const loaded = await getVaultAudio(res.item!.id)
      expect(loaded).not.toBeNull()
      expect(loaded?.title).toBe('Test Song')
      expect(loaded?.size).toBe(blob.size)
    })

    it('skips duplicate files with same name, size, and lastModified', async () => {
      const blob = new Blob(['audio data'], { type: 'audio/wav' })
      const meta = {
        name: 'dupe.wav',
        size: blob.size,
        lastModified: 5555,
      }

      const res1 = await saveVaultAudio(blob, meta)
      expect(res1.success).toBe(true)

      const res2 = await saveVaultAudio(blob, meta)
      expect(res2.success).toBe(false)
      expect(res2.skipped).toBe(true)

      const list = await listVaultMetadata()
      expect(list.filter((i) => i.name === 'dupe.wav')).toHaveLength(1)
    })

    it('deletes audio from vault and returns null on missing blob query', async () => {
      const blob = new Blob(['delete me'], { type: 'audio/mpeg' })
      const res = await saveVaultAudio(blob, { name: 'del.mp3', size: blob.size })
      expect(res.item).toBeDefined()

      await deleteVaultAudio(res.item!.id)
      const afterDel = await getVaultAudio(res.item!.id)
      expect(afterDel).toBeNull()

      const nonExistent = await getVaultAudio('vault_non_existent')
      expect(nonExistent).toBeNull()
    })
  })

  // 5. Library Backup: Export & Import JSON
  describe('5. Library Backup (Export & Import)', () => {
    it('exports library to valid JSON structure', () => {
      const store = useLibraryStore.getState()
      store.createPlaylist('Export Me')
      store.toggleLike({
        id: 't-export',
        title: 'Export Song',
        artist: 'Artist',
        duration: 150,
        sourceType: 'youtube',
        createdAt: Date.now(),
      })

      const jsonStr = store.exportLibraryJson()
      const parsed = JSON.parse(jsonStr)
      expect(parsed.version).toBe(2)
      expect(parsed.playlists).toHaveLength(1)
      expect(parsed.likedTracks).toHaveLength(1)
      expect(parsed.note).toContain('IndexedDB')
    })

    it('imports library JSON and merges playlists/likes with newer updatedAt winning', () => {
      const store = useLibraryStore.getState()
      const existingPl = store.createPlaylist('Existing Pl')

      const backupJson = JSON.stringify({
        version: 2,
        playlists: [
          {
            id: existingPl.id,
            name: 'Updated Name from Backup',
            trackIds: ['t1'],
            createdAt: 100,
            updatedAt: Date.now() + 5000,
          },
          {
            id: 'pl_new_from_backup',
            name: 'Imported Brand New',
            trackIds: [],
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ],
        likedTracks: [
          {
            id: 'new_liked_1',
            title: 'Imported Liked Song',
            artist: 'Import Artist',
            duration: 200,
            source: 'youtube',
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        ],
      })

      const res = store.importLibraryJson(backupJson)
      expect(res.success).toBe(true)
      expect(res.mergedPlaylists).toBe(2)
      expect(res.mergedLikes).toBe(1)

      const mergedPl = useLibraryStore.getState().playlists.find((p) => p.id === existingPl.id)
      expect(mergedPl?.name).toBe('Updated Name from Backup')
    })

    it('gracefully handles malformed JSON without corrupting store', () => {
      const store = useLibraryStore.getState()
      store.createPlaylist('Keep Me Safe')

      const badRes1 = store.importLibraryJson('not valid json {')
      expect(badRes1.success).toBe(false)
      expect(badRes1.error).toBeDefined()

      const badRes2 = store.importLibraryJson('null')
      expect(badRes2.success).toBe(false)

      expect(useLibraryStore.getState().playlists).toHaveLength(1)
    })
  })

  // 6. BUG-021: Official Video Resolver Tier A Channel Trust Gate Fixtures
  describe('6. BUG-021 Video Resolver Tier A Channel Trust Fixtures', () => {
    it('channel matches artist name normalized (The Weeknd vs The Weeknd / TheWeekndVEVO)', () => {
      expect(isChannelMatchingArtist('The Weeknd', 'The Weeknd')).toBe(true)
      expect(isChannelMatchingArtist('TheWeekndVEVO', 'The Weeknd')).toBe(true)
      expect(isChannelMatchingArtist('theweeknd', 'The Weeknd')).toBe(true)
      expect(isChannelMatchingArtist('David Dean Burkhart', 'The Weeknd')).toBe(false)
    })

    it('Blinding Lights: "David Dean Burkhart" is REJECTED from Tier A; Official Weeknd/VEVO PASSES Tier A', () => {
      // 1. David Dean Burkhart: NOT recognized label, does not match artist, NOT verified
      const trustDavid = checkTrustGate('David Dean Burkhart', 'The Weeknd', false)
      expect(trustDavid.pass).toBe(false)

      // Evaluation for candidate without official keyword
      const evalDavidNonOfficial = evaluateCandidate(
        {
          videoId: 'ddb_123',
          title: 'The Weeknd - Blinding Lights',
          channel: 'David Dean Burkhart',
          duration: 200,
          channelVerified: false,
        },
        {
          id: 'yt-blinding',
          title: 'Blinding Lights',
          artist: 'The Weeknd',
          duration: 200,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
        'Blinding Lights'
      )
      // Must NOT be Tier A!
      expect(evalDavidNonOfficial.tier).not.toBe('A')

      // 2. Official TheWeekndVEVO: PASSES Tier A
      const trustVevo = checkTrustGate('TheWeekndVEVO', 'The Weeknd', false)
      expect(trustVevo.pass).toBe(true)

      const evalVevo = evaluateCandidate(
        {
          videoId: 'vevo_123',
          title: 'The Weeknd - Blinding Lights (Official Music Video)',
          channel: 'TheWeekndVEVO',
          duration: 200,
          channelVerified: true,
        },
        {
          id: 'yt-blinding',
          title: 'Blinding Lights',
          artist: 'The Weeknd',
          duration: 200,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
        'Blinding Lights'
      )
      expect(evalVevo.pass).toBe(true)
      expect(evalVevo.tier).toBe('A')
    })

    it('Starboy: The Weeknd artist channel passes Tier A', () => {
      const trustWeeknd = checkTrustGate('The Weeknd', 'The Weeknd ft. Daft Punk', false)
      expect(trustWeeknd.pass).toBe(true)

      const evalStarboy = evaluateCandidate(
        {
          videoId: 'starboy_123',
          title: 'The Weeknd - Starboy ft. Daft Punk (Official Music Video)',
          channel: 'The Weeknd',
          duration: 230,
          channelVerified: true,
        },
        {
          id: 'yt-starboy',
          title: 'Starboy',
          artist: 'The Weeknd ft. Daft Punk',
          duration: 230,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
        'Starboy'
      )
      expect(evalStarboy.pass).toBe(true)
      expect(evalStarboy.tier).toBe('A')
    })

    it('Tum Hi Ho: T-Series passes Tier A as a recognized music label', () => {
      const trustTSeries = checkTrustGate('T-Series', 'Arijit Singh', false)
      expect(trustTSeries.pass).toBe(true)

      const evalTumHiHo = evaluateCandidate(
        {
          videoId: 'tumhiho_123',
          title: 'Tum Hi Ho Aashiqui 2 Full Song | Arijit Singh',
          channel: 'T-Series',
          duration: 262,
          channelVerified: true,
        },
        {
          id: 'yt-tumhiho',
          title: 'Tum Hi Ho',
          artist: 'Arijit Singh',
          duration: 262,
          sourceType: 'youtube',
          createdAt: Date.now(),
        },
        'Tum Hi Ho'
      )
      expect(evalTumHiHo.pass).toBe(true)
      expect(evalTumHiHo.tier).toBe('A')
    })
  })
})
