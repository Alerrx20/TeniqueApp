import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { RECIPES } from '../recipes/data/sample-recipes'
import { DIET_LABELS, conflictingAllergens, type Recipe } from '../recipes/domain/recipe'
import { RecipeCard } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const CATEGORY_LABELS = { starters: 'Entrantes', mains: 'Platos principales', desserts: 'Postres' } as const

const matches = (r: Recipe, q: string) =>
  !q ||
  [
    r.title,
    r.region,
    CATEGORY_LABELS[r.category],
    ...r.diets.map((d) => DIET_LABELS[d]),
    ...r.ingredients.map((i) => i.name),
  ].some((t) => normalize(t).includes(q))

type Filter = 'quick' | 'canarian' | 'vegetarian' | 'easy'

const FILTERS: [Filter, string, (r: Recipe) => boolean][] = [
  ['quick', 'Menos de 30 min', (r) => r.minutes < 30],
  ['canarian', 'Canarias', (r) => r.region === 'Canarias'],
  ['vegetarian', 'Vegetariana', (r) => r.diets.includes('vegetarian') || r.diets.includes('vegan')],
  ['easy', 'Fácil', (r) => r.difficulty === 'easy'],
]

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const text = params.get('q') ?? ''
  const { allergies } = useProfile()
  const [showHidden, setShowHidden] = useState(false)
  const [filter, setFilter] = useState<Filter | null>(null)

  const q = normalize(text.trim())
  const activeFilter = FILTERS.find(([key]) => key === filter)?.[2]
  const all = RECIPES.filter((r) => matches(r, q) && (!activeFilter || activeFilter(r)))
  const hidden = all.filter((r) => conflictingAllergens(r, allergies).length)
  const results = showHidden ? all : all.filter((r) => !hidden.includes(r))

  return (
    <div className="inner fade">
      <MobileHeader />
      <h1 className="lt">{text ? `“${text}”` : 'Buscar'}</h1>
      <label className="search mobile-only" style={{ marginTop: 12 }}>
        <Icon name="search" />
        <input
          type="search"
          value={text}
          placeholder="Plato o ingrediente"
          autoComplete="off"
          aria-label="Buscar"
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        />
      </label>
      <div className="chips">
        <span className="chip on">
          <Icon name="shield" />
          Mi perfil
        </span>
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            className={`chip${filter === key ? ' on' : ''}`}
            aria-pressed={filter === key}
            onClick={() => setFilter(filter === key ? null : key)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="count">
        {results.length} recetas{text ? ` con “${text}”` : ''}
      </p>
      {results.length ? (
        <div className="grid2">
          {results.map((r) => (
            <RecipeCard key={r.id} recipe={r} />
          ))}
        </div>
      ) : (
        <p className="sub">Nada por aquí. Prueba con un ingrediente, por ejemplo “garbanzos”.</p>
      )}
      {hidden.length > 0 && (
        <div className="note">
          <Icon name="shield" small />
          <span>
            {hidden.length} {hidden.length > 1 ? 'recetas ocultas' : 'receta oculta'} por tu perfil
          </span>
          <button onClick={() => setShowHidden(!showHidden)}>{showHidden ? 'Ocultar' : 'Mostrar'}</button>
        </div>
      )}
    </div>
  )
}
