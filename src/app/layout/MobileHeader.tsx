import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useProfile } from '../../features/profile/ProfileContext'
import { ThemeToggle } from '../../shared/ui/ThemeToggle'
import { Avatar } from '../../shared/ui/Avatar'

/** Screen header on mobile (on desktop the top bar replaces it) */
export function MobileHeader({ children }: { children?: ReactNode }) {
  const { displayName, avatarUrl } = useProfile()
  return (
    <div className="mhead">
      {children ?? <span />}
      <div className="mhead-actions">
        <ThemeToggle className="mthemebtn" />
        <Link className="mhead-av" to="/profile" aria-label="Tu perfil">
          <Avatar name={displayName} src={avatarUrl} />
        </Link>
      </div>
    </div>
  )
}
