import { Skeleton, SkeletonRegion, SkeletonText } from '../Skeleton'
import { RecipeCardSkeleton, RecipeGridSkeleton, RecipeRowSkeleton } from './RecipeSkeletons'

/*
 * One skeleton per screen, mirroring its real layout.
 * Shown while a screen is loading for the first time (see AppShell);
 * once a screen has been shown, navigating back keeps the previous content instead.
 */

/** Page title + subtitle, like `.lt` and `.sub` */
function TitleSkeleton({ w = 180, sub = true }: { w?: number; sub?: boolean }) {
  return (
    <div className="sk-title">
      <Skeleton w={w} h={30} r={8} />
      {sub && <Skeleton w={150} h={13} />}
    </div>
  )
}

export function HomeSkeleton() {
  return (
    <SkeletonRegion className="inner">
      <TitleSkeleton w={150} sub={false} />
      <div className="profilebar">
        <Skeleton w={160} h={30} r={10} />
        <Skeleton w={104} h={30} r={10} />
      </div>
      <Skeleton className="sk-hero" r={18} />
      <div className="cats">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="sk-cat">
            <Skeleton circle className="sk-cat-ph" />
            <Skeleton w={52} h={11} />
          </span>
        ))}
      </div>
      <div className="sh">
        <Skeleton w={160} h={20} r={6} />
      </div>
      <div className="rail">
        {Array.from({ length: 5 }, (_, i) => (
          <RecipeCardSkeleton key={i} />
        ))}
      </div>
    </SkeletonRegion>
  )
}

export function SearchSkeleton() {
  return (
    <SkeletonRegion className="inner">
      <TitleSkeleton w={130} sub={false} />
      <div className="chips">
        {[96, 80, 110, 88, 100].map((w, i) => (
          <Skeleton key={i} w={w} h={38} r={999} />
        ))}
      </div>
      <Skeleton w={110} h={12} style={{ margin: '18px 0 12px' }} />
      <RecipeGridSkeleton count={8} />
    </SkeletonRegion>
  )
}

export function KitchenSkeleton() {
  return (
    <SkeletonRegion className="inner">
      <TitleSkeleton w={170} sub={false} />
      <Skeleton h={40} r={10} style={{ maxWidth: 420, margin: '14px 0 6px' }} />
      <div style={{ marginTop: 20 }}>
        <RecipeGridSkeleton count={4} />
      </div>
    </SkeletonRegion>
  )
}

export function RecipeSkeleton() {
  return (
    <SkeletonRegion className="recipe">
      <div className="rgrid">
        <div className="rtop">
          <Skeleton className="fill" r={0} />
        </div>
        <div className="sheet">
          <SkeletonText lines={2} h={26} last="70%" />
          <Skeleton w={200} h={13} style={{ marginTop: 12 }} />
          <div className="author">
            <Skeleton w={40} h={40} circle />
            <div className="sk-col">
              <Skeleton w={110} h={13} />
              <Skeleton w={160} h={11} />
            </div>
          </div>
          <div className="stats">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i}>
                <Skeleton w={22} h={22} circle />
                <Skeleton w={48} h={13} />
                <Skeleton w={40} h={10} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="rbody">
        <div>
          <Skeleton w={140} h={20} r={6} style={{ margin: '28px 0 14px' }} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="sk-line">
              <Skeleton w={70} h={13} />
              <Skeleton w={`${50 + ((i * 17) % 40)}%`} h={13} />
            </div>
          ))}
        </div>
        <div>
          <Skeleton w={160} h={20} r={6} style={{ margin: '28px 0 14px' }} />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="sk-step">
              <Skeleton w={60} h={11} />
              <SkeletonText lines={3} h={13} last="55%" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  )
}

export function ListSkeleton() {
  return (
    <SkeletonRegion className="listpage inner">
      <TitleSkeleton w={240} />
      <div className="listgrid">
        <aside className="listside">
          <Skeleton w={130} h={12} style={{ margin: '6px 0 4px' }} />
          {Array.from({ length: 3 }, (_, i) => (
            <RecipeRowSkeleton key={i} />
          ))}
        </aside>
        <div>
          <Skeleton h={50} r={12} style={{ marginTop: 12 }} />
          {[5, 2].map((rows, s) => (
            <div key={s} className="aislecard">
              <Skeleton w={150} h={15} style={{ margin: '14px 0 10px' }} />
              {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="it">
                  <Skeleton w={22} h={22} r={6} />
                  <div className="sk-col" style={{ flex: 1 }}>
                    <Skeleton w="55%" h={14} />
                    <Skeleton w="35%" h={11} />
                  </div>
                  <Skeleton w={72} h={32} r={999} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  )
}

export function ChefSkeleton() {
  return (
    <SkeletonRegion className="chefhome">
      <div className="sk-center">
        <Skeleton w={110} h={13} />
        <Skeleton w={150} h={30} r={8} />
        <Skeleton w={140} h={13} />
      </div>
      <div className="glow">
        <Skeleton circle className="sk-chef" />
      </div>
      <Skeleton h={54} r={999} style={{ marginBottom: 14 }} />
      <div className="sugg">
        {[150, 120, 115, 95].map((w, i) => (
          <Skeleton key={i} w={w} h={36} r={999} />
        ))}
      </div>
    </SkeletonRegion>
  )
}

/** Chef answer while the AI is thinking: a short paragraph + two recipe rows */
export function ChefAnswerSkeleton() {
  return (
    <SkeletonRegion className="b sk-answer" label="El chef está preparando la respuesta…">
      <SkeletonText lines={2} h={13} last="45%" />
      <RecipeRowSkeleton />
      <RecipeRowSkeleton />
    </SkeletonRegion>
  )
}

/** Picks the skeleton that matches the screen being opened */
export function RouteSkeleton({ pathname }: { pathname: string }) {
  if (pathname.startsWith('/recipe')) return <RecipeSkeleton />
  if (pathname.startsWith('/search')) return <SearchSkeleton />
  if (pathname.startsWith('/chef')) return <ChefSkeleton />
  if (pathname.startsWith('/list')) return <ListSkeleton />
  if (pathname.startsWith('/my-kitchen')) return <KitchenSkeleton />
  return <HomeSkeleton />
}
