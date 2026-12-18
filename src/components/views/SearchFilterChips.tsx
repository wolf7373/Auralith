import { FolderOpen, MonitorPlay } from '../ui'
import { FilterChips } from './FilterChips'

export type SearchFilter = 'all' | 'youtube' | 'local'

interface SearchFilterChipsProps {
  value: SearchFilter
  onChange: (filter: SearchFilter) => void
  /** Saved files on this device, shown on the Local chip when there are any. */
  localCount: number
}

/** Stitch filter chips: where to look. Local searches the saved files by name, right on this device. */
export function SearchFilterChips({ value, onChange, localCount }: SearchFilterChipsProps) {
  return (
    <FilterChips<SearchFilter>
      label="Search in"
      value={value}
      onChange={onChange}
      options={[
        { id: 'all', label: 'All' },
        { id: 'youtube', label: 'Online', icon: MonitorPlay },
        { id: 'local', label: 'My files', icon: FolderOpen, iconClass: 'text-[var(--accent-secondary)]', count: localCount },
      ]}
    />
  )
}
