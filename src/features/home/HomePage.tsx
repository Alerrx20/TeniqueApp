import { Link } from 'react-router'
import { RECIPES, recipeById } from '../recipes/data/sample-recipes'
import { DIFFICULTY_LABELS, allergenList, conflictingAllergens } from '../recipes/domain/recipe'
import { decimal, euros } from '../recipes/domain/format'
import { Author, RecipeCard } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { PhotoPlaceholder } from '../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'

/** Category shortcuts: [label, hint, recipe whose photo is used] */
const CATEGORIES: [string, string, string][] = [
  ['Canarias', 'Tradición', 'papas'],
  ['Rápidas', '30 min', 'gazpacho'],
  ['Legumbres', 'Lentejas', 'lentejas'],
  ['De cuchara', 'Potajes', 'gofio'],
  ['Postres', 'Bienmesabe', 'bienmesabe'],
  ['Huevos', 'Tortilla', 'tortilla'],
  ['Guisos', 'Ropa vieja', 'ropavieja'],
]
/** Diet collections: [title, recipe count, recipe whose photo is used] */
const COLLECTIONS: [string, number, string][] = [
  ['Vegano para principiantes', 18, 'lentejas'],
  ['Cenas ligeras', 24, 'gazpacho'],
  ['Sin gluten sin complicarse', 31, 'conejo'],
]

const greeting = () => {
  const h = new Date().getHours()
  return h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

export function HomePage() {
  const { name, allergies, householdServings } = useProfile()
  const compatible = RECIPES.filter((r) => !conflictingAllergens(r, allergies).length)
  const featured = recipeById('papas')!
  const canarian = [
    ...compatible.filter((r) => r.region === 'Canarias'),
    ...compatible.filter((r) => r.region !== 'Canarias'),
  ].slice(0, 5)
  const summary = allergies.length ? `Sin ${allergenList(allergies)}` : 'Sin alergias'

  return (
    <div className="inner fade">
      <MobileHeader>
        <span className="greet">
          {greeting()}, {name}
        </span>
      </MobileHeader>
      <h1 className="lt">Para ti</h1>
      <div className="profilebar">
        <span className="pchip">
          <Icon name="shield" small />
          {summary}
        </span>
        <span className="pchip">
          <Icon name="users" small />
          {householdServings} raciones
        </span>
        <Link className="pchip edit" to="/welcome">
          <Icon name="edit" small />
          Editar
        </Link>
      </div>

      <Link className="hero scrim" to={`/recipe/${featured.id}`}>
        <PhotoPlaceholder tone={featured.tone} />
        <div className="tx">
          <small className="tag">Receta de la semana</small>
          <h3>{featured.title}</h3>
          <span className="mt">
            <span>
              ★ {decimal(featured.rating)} ({featured.ratingCount})
            </span>
            <span>{featured.minutes} min</span>
            <span>{DIFFICULTY_LABELS[featured.difficulty]}</span>
            <span>≈ {euros(featured.pricePerServing)}/rac</span>
          </span>
          <span className="go">
            Ver receta
            <Icon name="right" small />
          </span>
        </div>
      </Link>

      <div className="cats">
        {CATEGORIES.map(([label, hint, id]) => (
          <Link key={label} to={`/search?q=${encodeURIComponent(label)}`}>
            <PhotoPlaceholder tone={recipeById(id)!.tone} />
            <b>{label}</b>
            <small>{hint}</small>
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
            <PhotoPlaceholder tone={recipeById(id)!.tone} />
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
        {RECIPES.filter((r) => !r.official).map((r) => (
          <Link key={r.id} className="fi" to={`/recipe/${r.id}`}>
            <PhotoPlaceholder tone={r.tone} />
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
