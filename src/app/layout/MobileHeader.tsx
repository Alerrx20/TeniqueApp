import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useProfile } from '../../features/profile/ProfileContext'
import { ThemeToggle } from '../../shared/ui/ThemeToggle'

/** Screen header on mobile (on desktop the top bar replaces it) */
export function MobileHeader({ children }: { children?: ReactNode }) {
  const { name } = useProfile()
  return (
    <div className="mhead">
      {children ?? <span />}
      <div className="mhead-actions">
        <ThemeToggle className="mthemebtn" />
        <Link className="av" to="/welcome" aria-label="Tu perfil">
          {name[0]}
        </Link>
      </div>
    </div>
  )
}
