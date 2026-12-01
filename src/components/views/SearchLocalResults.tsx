import { useMemo } from 'react'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { searchLocalTracks } from '../../utils/searchLocal'
import { navigateTo } from '../../utils/hashRouter'
import { FolderOpen } from '../ui'
import { SectionHeader } from './SectionHeader'
import { Track } from './Track'
import { VirtualRows } from './VirtualRows'

interface SearchLocalResultsProps {
  /** Live text in the search box: local files are filtered as you type, no network. */
  query: string
  /** Short preview (the "All" filter): only shows when something matches, with "See all" past the limit. */
  limit?: number
  onSeeAll?: () => void
}

/** Saved files on this device that match the search box. */
export function SearchLocalResults({ query, limit, onSeeAll }: SearchLocalResultsProps) {
  const localTracks = useLibraryStore((s) => s.localTracks)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const currentId = usePlayerStore((s) => s.currentTrack?.id)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const queueRemaining = useSettingsStore((s) => s.queueRemainingOnSearchClick)
  const setQueue = useQueueStore((s) => s.setQueue)
  const addToQueue = useQueueStore((s) => s.addToQueue)
  const playNext = useQueueStore((s) => s.playNext)
  const matches = useMemo(() => searchLocalTracks(query, localTracks, vault), [query, localTracks, vault])

  const isPreview = limit !== undefined
  const typed = query.trim()
  if (isPreview && (!typed || matches.length === 0)) return null

  const shown = isPreview ? matches.slice(0, limit) : matches
  const more = matches.length - shown.length

  return (
    <section aria-label="Your files" className="space-y-3">
      <SectionHeader
        title="Your files"
        hindi="आपकी फ़ाइलें"
        chip={`${matches.length} ${matches.length === 1 ? 'file' : 'files'}`}
        action={more > 0 && onSeeAll ? { label: `See all ${matches.length}`, onClick: onSeeAll } : undefined}
      />
      {localTracks.length === 0 ? (
        <div className="p-6 rounded-[24px] glass text-center space-y-3">
          <FolderOpen className="w-6 h-6 mx-auto text-[var(--accent-secondary)]" />
          <p className="text-sm text-[var(--text-secondary)]">No songs saved on this device yet.</p>
          <button
            type="button"
            onClick={() => navigateTo('library', { libraryTab: 'local' })}
            className="min-h-[44px] px-5 rounded-full bg-[var(--text-primary)] text-sm font-semibold text-[var(--on-accent)] shadow-[0_0_24px_-8px_var(--aura-1)] hover:brightness-110 cursor-pointer transition"
          >
            Add files in Library
          </button>
        </div>
      ) : matches.length === 0 ? (
        <p className="p-6 rounded-[24px] glass text-center text-sm text-[var(--text-secondary)]">
          No saved file matches &quot;{typed}&quot;.
        </p>
      ) : (
        <VirtualRows
          items={shown}
          keyOf={(track) => track.id}
          renderRow={(track, i) => (
            <Track
              track={track}
              index={i}
              isActive={track.id === currentId}
              onPlay={() => {
                void playTrack(track)
                if (queueRemaining) setQueue(matches, i)
              }}
              onAddToQueue={addToQueue}
              onPlayNext={playNext}
            />
          )}
        />
      )}
    </section>
  )
}
