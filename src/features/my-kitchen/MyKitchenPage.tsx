import { useState } from 'react'
import { RECIPES, recipeById } from '../recipes/data/sample-recipes'
import { RecipeCard } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { RobotChef } from '../../shared/mascot/RobotChef'
import { PhotoPlaceholder } from '../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'

type Tab = 'saved' | 'mine' | 'collections'

const TABS: [Tab, string][] = [
  ['saved', 'Guardadas'],
  ['mine', 'Mis recetas'],
  ['collections', 'Colecciones'],
]

/** Sample collections: [title, recipe ids for the collage, recipe count] */
const COLLECTIONS: [string, string[], number][] = [
  ['Cenas rápidas', ['gazpacho', 'tortilla', 'gofio'], 6],
  ['Domingos en familia', ['ropavieja', 'conejo', 'papas'], 9],
]

export function MyKitchenPage() {
  const { favorites } = useProfile()
  const [tab, setTab] = useState<Tab>('saved')
  const saved = RECIPES.filter((r) => favorites.includes(r.id))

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

      {tab === 'saved' &&
        (saved.length ? (
          <div className="grid2" style={{ marginTop: 20 }}>
            {saved.map((r) => (
              <RecipeCard key={r.id} recipe={r} />
            ))}
          </div>
        ) : (
          <p className="sub" style={{ marginTop: 20 }}>
            Pulsa el corazón de una receta para guardarla aquí.
          </p>
        ))}

      {tab === 'mine' && (
        <div className="empty">
          <RobotChef state="stir" size="180px" />
          <p className="sub">Aún no has creado recetas. El editor llega en la próxima versión.</p>
          <button className="btn sm" disabled>
            <Icon name="plus" small />
            Nueva receta
          </button>
        </div>
      )}

      {tab === 'collections' && (
        <div className="grid2" style={{ marginTop: 20 }}>
          {COLLECTIONS.map(([title, ids, count]) => (
            <div key={title} className="card">
              <div className="collage">
                {ids.map((id) => (
                  <PhotoPlaceholder key={id} tone={recipeById(id)!.tone} />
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
