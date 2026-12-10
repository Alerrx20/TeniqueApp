import './chef-robot.js'
import type { ChefState } from './chef-robot.js'

export type { ChefState }

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'tenique-chef': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        state?: ChefState
        base?: string
        size?: string
      }
    }
  }
}

const IMAGE_BASE = `${import.meta.env.BASE_URL}chef/`

/**
 * Official mascot: Robot Chef (<tenique-chef> Web Component).
 * One WebP base image per state + animated CSS/SVG layers.
 * States and their images are defined in STATES (chef-robot.js).
 */
export function RobotChef({
  state = 'idle',
  size,
  className,
}: {
  state?: ChefState
  size?: string
  className?: string
}) {
  return <tenique-chef state={state} base={IMAGE_BASE} size={size} className={className} />
}
