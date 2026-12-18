import { useState } from 'react'
import { Link } from 'react-router'
import { useRecipes } from '../recipes/RecipesContext'
import { toneFor } from '../recipes/data/recipesRepository'
import { useAuth } from '../auth/AuthContext'
import { RecipeCard } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { RobotChef } from '../../shared/mascot/RobotChef'
import { PhotoPlaceholder } from '../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'
import { DiscoverCard } from './DiscoverCard'

type Tab = 'saved' | 'mine' | 'collections'

const TABS: [Tab, string][] = [
  ['saved', 'Guardadas'],
  ['mine', 'Mis recetas'],
  ['collections', 'Colecciones'],
]

/** Sample collections: [title, recipe ids for the collage, recipe count] */
/** Below this many saved recipes, "Guardadas" also shows the invitation to discover more */
const FEW_SAVED = 4

const COLLECTIONS: [string, string[], number][] = [
  ['Cenas rápidas', ['gazpacho', 'tortilla', 'gofio'], 6],
  ['Domingos en familia', ['ropavieja', 'conejo', 'papas'], 9],
]

export function MyKitchenPage() {
  const { favorites } = useProfile()
  const [tab, setTab] = useState<Tab>('saved')
  const { recipes, recipeById, mine } = useRecipes()
  const { user, enabled } = useAuth()
  const saved = recipes.filter((r) => favorites.includes(r.id))

  return (
    <div className="inner fade">
      <MobileHeader />
      <h1 className="lt">Mi cocina</h1>
      <div className="segc" role="tablist" style={{ maxWidth: 420 }}>
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'saved' && (
        <>
          {saved.length > 0 && (
            <div className="grid2" style={{ marginTop: 20 }}>
              {saved.map((r) => (
                <RecipeCard key={r.id} recipe={r} />
              ))}
            </div>
          )}
          {saved.length < FEW_SAVED && <DiscoverCard empty={!saved.length} />}
        </>
      )}

      {tab === 'mine' &&
        (mine.length > 0 ? (
          <>
            <div className="mine-bar">
              <Link className="btn sm" to="/recipe/new">
                <Icon name="plus" small />
                Nueva receta
              </Link>
            </div>
            <div className="grid2">
              {mine.map((r) => (
                <RecipeCard key={r.id} recipe={r} />
              ))}
            </div>
          </>
        ) : (
          <div className="empty">
            <RobotChef state="stir" size="180px" />
            <p className="sub">
              {!enabled
                ? 'Las cuentas aún no están activadas en esta versión.'
                : user
                  ? 'Aún no has creado recetas. Escribe la primera: puedes guardarla como borrador y publicarla cuando quieras.'
                  : 'Inicia sesión para escribir tus recetas y compartirlas con la comunidad.'}
            </p>
            {enabled && (
              <Link className="btn sm" to={user ? '/recipe/new' : '/login'} state={{ from: '/recipe/new' }}>
                <Icon name="plus" small />
                {user ? 'Nueva receta' : 'Entrar'}
              </Link>
            )}
          </div>
        ))}

      {tab === 'collections' && (
        <div className="grid2" style={{ marginTop: 20 }}>
          {COLLECTIONS.map(([title, ids, count]) => (
            <div key={title} className="card">
              <div className="collage">
                {ids.map((id) => (
                  <PhotoPlaceholder key={id} tone={recipeById(id)?.tone ?? toneFor(id)} />
                ))}
              </div>
              <span className="t">{title}</span>
              <span className="meta">{count} recetas</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
