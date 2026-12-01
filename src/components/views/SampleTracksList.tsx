import { StaggerContainer, StaggerItem, HoverLift, Plus } from '../ui'

const SAMPLE_TRACKS = [
  { id: 'gotye', title: 'Somebody That I Used To Know', artist: 'Gotye ft. Kimbra', ytId: '8UVNT4wvIGY' },
  { id: 'astley', title: 'Never Gonna Give You Up', artist: 'Rick Astley', ytId: 'dQw4w9WgXcQ' },
  { id: 'synth', title: 'Resonance', artist: 'HOME', ytId: '8GW6sLrK40k' },
]

interface SampleTracksListProps {
  onPlay: (ytId: string, title: string, artist: string) => void
  onAddToQueue: (ytId: string, title: string, artist: string) => void
}

export function SampleTracksList({ onPlay, onAddToQueue }: SampleTracksListProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-secondary)]">Sample Tracks</h3>
        <span className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-glass)] px-2 py-0.5 rounded-full">
          SAMPLE (temporary, Phase 4 mein hat jayega)
        </span>
      </div>
      <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SAMPLE_TRACKS.map((tile, i) => (
          <StaggerItem key={tile.id} index={i}>
            <HoverLift>
              <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] hover:border-[var(--color-primary)]/40 border border-[var(--border-subtle)] space-y-2 transition-colors">
                <div className="cursor-pointer" onClick={() => onPlay(tile.ytId, tile.title, tile.artist)}>
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">{tile.title}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{tile.artist}</p>
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[var(--border-subtle)]/50">
                  <button
                    type="button"
                    onClick={() => onAddToQueue(tile.ytId, tile.title, tile.artist)}
                    className="px-2 py-1 rounded-lg bg-[var(--bg-base)] border border-[var(--border-subtle)] hover:border-[var(--color-primary)]/50 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer transition-colors"
                    title="Add to Queue"
                  >
                    <Plus className="w-3 h-3 text-[var(--color-primary)]" />
                    <span>Queue</span>
                  </button>
                </div>
              </div>
            </HoverLift>
          </StaggerItem>
        ))}
      </StaggerContainer>
    </section>
  )
}
