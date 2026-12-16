import { THEME_LABELS, useTheme } from '../hooks/useTheme'
import { Icon } from './Icon'

const ICONS = { system: 'contrast', light: 'sun', dark: 'moon' } as const

/** Cycles Automático → Claro → Oscuro */
export function ThemeToggle({ className = 'iconbtn' }: { className?: string }) {
  const { theme, cycle } = useTheme()
  return (
    <button
      type="button"
      className={className}
      onClick={cycle}
      aria-label={`Tema: ${THEME_LABELS[theme]}. Cambiar tema`}
      title={`Tema: ${THEME_LABELS[theme]}`}
    >
      <Icon name={ICONS[theme]} />
    </button>
  )
}
