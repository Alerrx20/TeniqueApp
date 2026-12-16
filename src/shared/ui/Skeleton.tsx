import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

type Size = number | string

/**
 * Placeholder block with a soft shimmer, shaped like the content that is coming.
 * Size comes from `w`/`h` or from a CSS class (default height: one text line).
 * Purely decorative: wrap a group of them in <SkeletonRegion> so screen readers
 * hear "Cargando…" once instead of every block.
 */
export function Skeleton({
  w,
  h,
  r,
  circle = false,
  className = '',
  style,
}: {
  w?: Size
  h?: Size
  r?: Size
  circle?: boolean
  className?: string
  style?: CSSProperties
}) {
  return (
    <span
      className={`sk${circle ? ' circle' : ''} ${className}`.trim()}
      style={{ width: w, height: h, borderRadius: circle ? '50%' : r, ...style }}
      aria-hidden="true"
    />
  )
}

/** Several text lines; the last one is shorter, like a real paragraph */
export function SkeletonText({ lines = 2, h = 12, last = '60%' }: { lines?: number; h?: Size; last?: Size }) {
  return (
    <span className="sk-text" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} h={h} w={i === lines - 1 ? last : '100%'} />
      ))}
    </span>
  )
}

/** Announces the loading state once and hides the decorative blocks from assistive tech */
export function SkeletonRegion({
  label = 'Cargando…',
  className = '',
  children,
}: {
  label?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`sk-region ${className}`.trim()} role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

/**
 * Renders its children only after `delay` ms. Used for Suspense fallbacks so
 * fast loads (under ~300 ms) show nothing instead of a skeleton that flashes.
 */
export function Delayed({ delay = 300, children }: { delay?: number; children: ReactNode }) {
  const [show, setShow] = useState(delay <= 0)
  useEffect(() => {
    if (delay <= 0) return
    const t = window.setTimeout(() => setShow(true), delay)
    return () => window.clearTimeout(t)
  }, [delay])
  return show ? children : null
}
