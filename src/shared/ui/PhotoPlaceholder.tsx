import type { CSSProperties } from 'react'
import type { Tone } from '../../features/recipes/domain/recipe'

/**
 * Blurred, blurhash-like gradient that stands in for the photo
 * until there are real photos (AI-generated and labelled).
 */
export function PhotoPlaceholder({ tone, className = '' }: { tone: Tone; className?: string }) {
  const style = { '--d': tone[0], '--a': tone[1], '--b': tone[2], '--c': tone[3] } as CSSProperties
  return <div className={`ph ${className}`.trim()} style={style} />
}
