import { Suspense, useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useProfile } from '../../features/profile/ProfileContext'
import { useShoppingList } from '../../features/shopping-list/useShoppingList'
import { Icon, type IconName } from '../../shared/ui/Icon'
import { ThemeToggle } from '../../shared/ui/ThemeToggle'
import { Avatar } from '../../shared/ui/Avatar'
import { Delayed } from '../../shared/ui/Skeleton'
import { RouteSkeleton } from '../../shared/ui/skeletons/PageSkeletons'
import { prefetchPages } from '../lazyPages'

const SECTIONS: { to: string; icon: IconName; label: string; sideLabel?: string }[] = [
  { to: '/', icon: 'home', label: 'Para ti' },
  { to: '/search', icon: 'search', label: 'Buscar' },
  { to: '/chef', icon: 'spark', label: 'Chef', sideLabel: 'Chef IA' },
  { to: '/list', icon: 'basket', label: 'Lista' },
  { to: '/my-kitchen', icon: 'book', label: 'Mi cocina' },
]

/** The recipe page belongs to the Search section */
const activeSection = (path: string) => (path.startsWith('/recipe') ? '/search' : path)

/**
 * Responsive shell:
 * - Mobile: full-screen content + bottom tab bar.
 * - Desktop (≥ 900 px): sidebar + top bar with search.
 * Both navigations are always rendered and CSS decides which one shows.
 */
export function AppShell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { displayName, avatarUrl, householdServings, signedIn } = useProfile()
  const { pending } = useShoppingList()
  const active = activeSection(pathname)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(prefetchPages, [])

  const badge = (to: string) =>
    to === '/chef' ? (
      <span className="badge spark">
        <Icon name="spark" />
        IA
      </span>
    ) : to === '/list' && pending > 0 ? (
      <span className="badge" aria-label={`${pending} por comprar`}>
        {pending}
      </span>
    ) : null

  const links = (className: string, desktop = false) =>
    SECTIONS.map((s) => (
      <NavLink key={s.to} to={s.to} className={className} aria-current={active === s.to ? 'page' : undefined}>
        <Icon name={s.icon} />
        {desktop ? (s.sideLabel ?? s.label) : s.label}
        {desktop && badge(s.to)}
      </NavLink>
    ))

  return (
    <div className="app">
      <aside className="side">
        <Link className="logo" to="/">
          <img src={`${import.meta.env.BASE_URL}icons/icon-64.png`} alt="" />
          Tenique
        </Link>
        <nav aria-label="Secciones">{links('nav', true)}</nav>
        <Link className="me" to="/profile">
          <Avatar name={displayName} src={avatarUrl} />
          <div>
            <b>{displayName}</b>
            <span>{signedIn ? 'Tu perfil' : 'Entra o crea tu cuenta'}</span>
          </div>
          <Icon name="settings" />
        </Link>
      </aside>

      <div className="col">
        <header className="topbar">
          <label className="search">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Busca un plato, ingrediente o cocina…"
              aria-label="Buscar"
              autoComplete="off"
              value={pathname === '/search' ? (params.get('q') ?? '') : ''}
              onChange={(e) =>
                navigate(`/search${e.target.value ? `?q=${encodeURIComponent(e.target.value)}` : ''}`, {
                  replace: pathname === '/search',
                })
              }
            />
          </label>
          <div className="actions">
            <ThemeToggle />
            <Link className="iconbtn" to="/search" aria-label="Filtros">
              <Icon name="sliders" />
            </Link>
            <Link className="pill" to="/profile">
              <Icon name="users" />
              {householdServings} raciones
            </Link>
          </div>
        </header>
        <main>
          {/*
           * First load of a screen: its skeleton, only if it takes over 300 ms.
           * Later navigations run in a transition, so React keeps the current
           * screen until the next one is ready instead of flashing a skeleton.
           */}
          <Suspense
            fallback={
              <Delayed>
                <RouteSkeleton pathname={pathname} />
              </Delayed>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav className="tabbar" aria-label="Secciones">
        {links('tab')}
      </nav>
    </div>
  )
}
