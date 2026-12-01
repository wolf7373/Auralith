import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { saveVaultAudio, listVaultMetadata } from '../services/vault/vaultDb'
import { useLocalFileImport } from '../hooks/useLocalFileImport'
import { usePlayerStore } from '../stores/playerStore'
import type { Track } from '../types'

vi.mock('../services/vault/audioMetadata', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/vault/audioMetadata')>()),
  extractAudioDuration: vi.fn(async () => 200),
}))
vi.mock('../services/vault/vaultDb', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/vault/vaultDb')>()
  return { ...real, saveVaultAudio: vi.fn(real.saveVaultAudio) }
})

const playTrack = vi.fn<(t: Track) => Promise<void>>(async () => {})

describe('Home "open a local file" import', () => {
  beforeEach(() => {
    playTrack.mockClear()
    usePlayerStore.setState({ playTrack })
  })

  it('picking a file that is already saved plays the saved copy, not a new "local:<file name>" track', async () => {
    const file = new File(['abc'], 'Kesariya - Arijit Singh.mp3', { type: 'audio/mpeg', lastModified: 1 })
    const { result } = renderHook(() => useLocalFileImport())
    await act(() => result.current.importFile(file))
    await act(() => result.current.importFile(file))

    const saved = (await listVaultMetadata()).filter((m) => m.name === file.name)
    expect(saved).toHaveLength(1)
    const ids = playTrack.mock.calls.map(([t]) => t.id)
    expect(ids).toEqual([`local:${saved[0]?.id}`, `local:${saved[0]?.id}`])
    expect(result.current.error).toBeNull()
  })

  it('a failed save (e.g. storage full) shows an error and plays nothing', async () => {
    vi.mocked(saveVaultAudio).mockRejectedValueOnce(new Error('QuotaExceededError'))
    const file = new File(['xyz'], 'Tum Hi Ho.flac', { type: 'audio/flac', lastModified: 2 })
    const { result } = renderHook(() => useLocalFileImport())
    await act(() => result.current.importFile(file))

    expect(result.current.error).toBe('Could not save "Tum Hi Ho.flac": QuotaExceededError')
    expect(playTrack).not.toHaveBeenCalled()
  })
})
