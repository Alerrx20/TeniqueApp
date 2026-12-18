import { Link } from 'react-router'
import { useRecipes } from '../recipes/RecipesContext'
import { DIFFICULTY_LABELS, conflictingAllergens } from '../recipes/domain/recipe'
import { toneFor } from '../recipes/data/recipesRepository'
import { approxPrice, ratingLabel } from '../recipes/domain/format'
import { Author, RecipeCard } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { AllergyChip } from '../profile/AllergyChip'
import { PhotoPlaceholder } from '../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'

/** Category shortcuts: [short label, recipe whose photo is used] */
const CATEGORIES: [string, string][] = [
  ['Canarias', 'papas'],
  ['Rápidas', 'gazpacho'],
  ['Legumbres', 'lentejas'],
  ['De cuchara', 'gofio'],
  ['Postres', 'bienmesabe'],
  ['Huevos', 'tortilla'],
  ['Guisos', 'ropavieja'],
]
/** Diet collections: [title, recipe count, recipe whose photo is used] */
const COLLECTIONS: [string, number, string][] = [
  ['Vegano para principiantes', 18, 'lentejas'],
  ['Cenas ligeras', 24, 'gazpacho'],
  ['Sin gluten sin complicarse', 31, 'conejo'],
]

const FALLBACK_TONE = toneFor('tenique')

const greeting = () => {
  const h = new Date().getHours()
  return h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

export function HomePage() {
  const { name, allergies, householdServings } = useProfile()
  const { published, recipeById } = useRecipes()
  const compatible = published.filter((r) => !conflictingAllergens(r, allergies).length)
  const featured = recipeById('papas') ?? published[0]
  const community = published.filter((r) => !r.official).slice(0, 8)
  const canarian = [
    ...compatible.filter((r) => r.region === 'Canarias'),
    ...compatible.filter((r) => r.region !== 'Canarias'),
  ].slice(0, 5)

  return (
    <div className="inner fade">
      <MobileHeader>
        <span className="greet">
          {greeting()}
          {name && `, ${name}`}
        </span>
      </MobileHeader>
      <h1 className="lt">Para ti</h1>
      <div className="profilebar">
        <div className="pchips">
          <AllergyChip allergies={allergies} />
          <span className="pchip" aria-label={`${householdServings} raciones`}>
            <Icon name="users" small />
            {householdServings}
            <span className="pchip-long"> raciones</span>
          </span>
        </div>
        <Link className="pchip edit" to="/profile" aria-label="Editar perfil">
          <Icon name="edit" small />
          <span className="edit-label">Editar</span>
        </Link>
      </div>

      {featured && (
      <Link className="hero scrim" to={`/recipe/${featured.id}`}>
        <PhotoPlaceholder tone={featured.tone} src={featured.photo} />
        <div className="tx">
          <small className="tag">Receta de la semana</small>
          <h3>{featured.title}</h3>
          <span className="mt">
            <span className="star">
              <i>★</i> {ratingLabel(featured.rating, featured.ratingCount)}
              {featured.ratingCount > 0 && ` (${featured.ratingCount})`}
            </span>
            <span>{featured.minutes} min</span>
            <span>{DIFFICULTY_LABELS[featured.difficulty]}</span>
            {featured.pricePerServing !== null && <span>{approxPrice(featured.pricePerServing, 1, '/ración')}</span>}
          </span>
          <span className="go">
            Ver receta
            <Icon name="right" small />
          </span>
        </div>
      </Link>
      )}

      <div className="cats">
        {CATEGORIES.map(([label, id]) => (
          <Link key={label} to={`/search?q=${encodeURIComponent(label)}`}>
            <PhotoPlaceholder tone={recipeById(id)?.tone ?? FALLBACK_TONE} src={recipeById(id)?.photo} />
            <b>{label}</b>
          </Link>
        ))}
      </div>

      <div className="sh">
        <h2>Cocina canaria</h2>
        <Link to="/search?q=Canarias">
          Ver todo <Icon name="right" small />
        </Link>
      </div>
      <div className="rail">
        {canarian.map((r) => (
          <RecipeCard key={r.id} recipe={r} />
        ))}
      </div>

      <div className="sh">
        <h2>Dietas</h2>
      </div>
      <div className="colls">
        {COLLECTIONS.map(([title, count, id]) => (
          <Link key={title} className="coll scrim" to="/search">
            <PhotoPlaceholder tone={recipeById(id)?.tone ?? FALLBACK_TONE} />
            <span className="tx">
              <b>{title}</b>
              <span>{count} recetas</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="sh">
        <h2>De la comunidad</h2>
      </div>
      <div className="feed">
        {community.map((r) => (
          <Link key={r.id} className="fi" to={`/recipe/${r.id}`}>
            <PhotoPlaceholder tone={r.tone} src={r.photo} />
            <div>
              <div className="t">{r.title}</div>
              <div className="by">
                <Author recipe={r} />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
