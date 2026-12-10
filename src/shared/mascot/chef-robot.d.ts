export type ChefState =
  | 'idle'
  | 'wave'
  | 'listen'
  | 'think'
  | 'talk'
  | 'perfect'
  | 'serve'
  | 'stir'
  | 'cool'
  | 'love'
  | 'alert'

export interface ChefStateDefinition {
  label: string
  img: string
  provisional?: boolean
  motion: string
  fx: string[]
}

export const STATES: Record<ChefState, ChefStateDefinition>
