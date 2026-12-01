import { Skeleton } from '../ui'

/** Placeholder cards in the shape of the result cards while a search runs. */
export function SearchSkeleton() {
  return (
    <div className="space-y-2 select-none" data-testid="search-skeleton">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-3 pl-2 pr-3 py-2 rounded-2xl bg-[var(--bg-low)]">
          <Skeleton width={56} height={56} rounded="lg" />
          <div className="flex-1 space-y-2">
            <Skeleton width="60%" height={14} rounded="sm" />
            <Skeleton width="35%" height={12} rounded="sm" />
          </div>
          <Skeleton width={28} height={28} rounded="full" />
        </div>
      ))}
    </div>
  )
}
