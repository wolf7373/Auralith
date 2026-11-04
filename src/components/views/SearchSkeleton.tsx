import { Skeleton } from '../ui'

export function SearchSkeleton() {
  return (
    <div className="space-y-3 pt-3 select-none" data-testid="search-skeleton">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-white/[0.02] border border-[var(--border-subtle)]"
        >
          <Skeleton width={20} height={16} rounded="sm" />
          <Skeleton width={40} height={40} rounded="lg" />
          <div className="flex-1 space-y-2">
            <Skeleton width="60%" height={16} rounded="sm" />
            <Skeleton width="35%" height={12} rounded="sm" />
          </div>
          <Skeleton width={36} height={36} rounded="full" />
        </div>
      ))}
    </div>
  )
}

