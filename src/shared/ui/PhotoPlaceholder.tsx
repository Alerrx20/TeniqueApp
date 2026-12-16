import type { CSSProperties } from 'react'
import type { Tone } from '../../features/recipes/domain/recipe'

/**
 * Recipe photo frame. Always paints a blurred, blurhash-like gradient;
 * when `src` is given the photo covers it (and the gradient stays visible
 * while it loads or if it fails), so every frame looks clean with or without a photo.
 * The photo fades in once loaded: the gradient acts as its skeleton.
 */
export function PhotoPlaceholder({ tone, src, className = '' }: { tone: Tone; src?: string; className?: string }) {
  const style = { '--d': tone[0], '--a': tone[1], '--b': tone[2], '--c': tone[3] } as CSSProperties
  return (
    <div className={`ph ${className}`.trim()} style={style}>
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(e) => e.currentTarget.classList.add('in')}
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
    </div>
  )
}
