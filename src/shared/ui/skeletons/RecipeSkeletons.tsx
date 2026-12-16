import { Skeleton, SkeletonText } from '../Skeleton'

/*
 * Skeletons shaped like the real recipe components (same classes, same sizes),
 * so the layout does not jump when the content arrives.
 * Reuse them when recipes come from the server.
 */

/** Same frame as <RecipeCard> */
export function RecipeCardSkeleton() {
  return (
    <div className="card sk-card">
      <div className="pw">
        <Skeleton className="fill" r={0} />
      </div>
      <span className="t">
        <SkeletonText lines={2} h={13} last="70%" />
      </span>
      <span className="meta">
        <Skeleton w={34} h={11} />
        <Skeleton w={44} h={11} />
        <Skeleton w={40} h={11} />
      </span>
    </div>
  )
}

/** Same frame as <RecipeRow> (chef answers, shopping list) */
export function RecipeRowSkeleton() {
  return (
    <div className="rc sk-card">
      <Skeleton w={60} h={60} r={10} />
      <div className="sk-col">
        <Skeleton w="80%" h={13} />
        <Skeleton w="45%" h={11} />
      </div>
    </div>
  )
}

export function RecipeGridSkeleton({ count = 8, className = 'grid2' }: { count?: number; className?: string }) {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, i) => (
        <RecipeCardSkeleton key={i} />
      ))}
    </div>
  )
}
