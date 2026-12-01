import type { ReactNode } from 'react'
import type { LibraryTab } from '../../stores/uiStore'
import type { Track } from '../../types'
import { useLibraryStore } from '../../stores/libraryStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useQueueStore } from '../../stores/queueStore'
import { snapshotToTrack, vaultMetaToTrack } from '../../stores/libraryTypes'
import { formatBytes, vaultSummary } from '../../utils/librarySummary'
import { localFormat } from '../../utils/trackBadge'
import { ChevronRight, FileAudio, Heart } from '../ui'
import { SwipeStack, type StackCard } from './SwipeStack'

const TOP = 5

interface PileProps {
  label: string
  hindi: string
  line: string
  cards: StackCard[]
  empty: { icon: ReactNode; title: string; text: string }
  onOpen: () => void
}

/** One pile plus its name; the name opens the full list. */
function Pile({ label, hindi, line, cards, empty, onOpen }: PileProps) {
  const emptyCard = (
    <button
      type="button"
      onClick={onOpen}
      className="w-full h-full p-4 rounded-[26px] glass hover:border-[var(--border-hover)] flex flex-col justify-end gap-1.5 text-left cursor-pointer transition-colors"
    >
      <span className="w-11 h-11 mb-auto rounded-2xl bg-[var(--color-primary-tint)] text-[var(--color-primary-soft)] flex items-center justify-center">{empty.icon}</span>
      <span className="text-sm font-semibold text-[var(--text-primary)]">{empty.title}</span>
      <span className="text-xs text-[var(--text-secondary)]">{empty.text}</span>
    </button>
  )
  return (
    <section aria-label={label} className="min-w-0 max-w-[17rem] w-full">
      <div className="pt-6">
        <SwipeStack cards={cards} empty={emptyCard} />
      </div>
      <button type="button" onClick={onOpen} className="group mt-4 w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer">
        <span className="min-w-0">
          <span className="block font-display font-bold text-[1.05rem] md:text-[1.25rem] tracking-[-0.01em] text-[var(--text-primary)] truncate">{label}</span>
          <span lang="hi" className="block text-xs font-medium text-[var(--color-primary-soft)] truncate">
            {hindi}
          </span>
          <span className="mt-1 block text-sm text-[var(--text-secondary)] tabular-nums truncate">{line}</span>
        </span>
        <ChevronRight className="w-5 h-5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition" />
      </button>
    </section>
  )
}

/** Liked songs and the files on this device as two swipeable piles (top 5 each). Real counts only. */
export function LibraryStacks({ onShow }: { onShow: (tab: LibraryTab) => void }) {
  const allLiked = useLibraryStore((s) => s.likedTracks)
  const vault = useLibraryStore((s) => s.localVaultMeta)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const liked = allLiked.filter((t) => !t.deletedAt).map(snapshotToTrack)
  const newest = [...vault].sort((a, b) => b.addedAt - a.addedAt)
  const files = newest.map(vaultMetaToTrack)
  const { count, bytes } = vaultSummary(vault)
  const playFrom = (list: Track[], index: number) => {
    useQueueStore.getState().setQueue(list, index)
    const t = list[index]
    if (t) void playTrack(t)
  }

  return (
    <div className="grid grid-cols-2 gap-4 md:gap-8">
      <Pile
        label="Liked songs"
        hindi="पसंद किए गाने"
        line={`${liked.length} ${liked.length === 1 ? 'song' : 'songs'}`}
        cards={liked.slice(0, TOP).map((track, i) => ({ track, onPlay: () => playFrom(liked, i) }))}
        empty={{ icon: <Heart className="w-5 h-5" />, title: 'No liked songs yet', text: 'Tap the heart on any song to keep it here.' }}
        onOpen={() => onShow('liked')}
      />
      <Pile
        label="Local files"
        hindi="स्थानीय फ़ाइलें"
        line={count > 0 ? `${count} ${count === 1 ? 'file' : 'files'}, ${formatBytes(bytes)}` : 'Add files'}
        cards={files.slice(0, TOP).map((track, i) => ({ track, badge: localFormat(newest[i]!), onPlay: () => playFrom(files, i) }))}
        empty={{ icon: <FileAudio className="w-5 h-5" />, title: 'Add your own files', text: 'MP3, FLAC, WAV or M4A. They stay on this device.' }}
        onOpen={() => onShow('local')}
      />
    </div>
  )
}
