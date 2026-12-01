import { ArrowLeft } from '../ui'
import { navigateTo } from '../../utils/hashRouter'

/** Glass pill back to the Library's playlists. */
export function BackButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => navigateTo('library', { libraryTab: 'playlists' })}
      className="h-10 px-4 rounded-full glass flex items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{label}</span>
    </button>
  )
}
