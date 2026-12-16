import { useEffect } from 'react'
import { usePersistentState } from './usePersistentState'

export type Theme = 'system' | 'light' | 'dark'

const ORDER: Theme[] = ['system', 'light', 'dark']
export const THEME_LABELS: Record<Theme, string> = { system: 'Automático', light: 'Claro', dark: 'Oscuro' }

/**
 * Light / dark theme. "system" follows the device; the choice is remembered.
 * index.html applies the stored value before the first paint to avoid a flash.
 */
export function useTheme() {
  const [theme, setTheme] = usePersistentState<Theme>('tenique.theme', 'system')

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
  }, [theme])

  const cycle = () => setTheme(ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length])
  return { theme, setTheme, cycle }
}
