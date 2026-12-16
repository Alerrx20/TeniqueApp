import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { recipeById } from '../data/sample-recipes'
import { DIFFICULTY_LABELS, allergenList, conflictingAllergens } from '../domain/recipe'
import { decimal, euros, formatQuantity } from '../domain/format'
import { useProfile } from '../../profile/ProfileContext'
import { PhotoPlaceholder } from '../../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../../shared/ui/Icon'

export function RecipePage() {
  const { id } = useParams()
  const r = recipeById(id)
  const navigate = useNavigate()
  const { allergies, householdServings, isFavorite, toggleFavorite } = useProfile()
  const [servings, setServings] = useState(householdServings)

  if (!r) return <Navigate to="/search" replace />

  const factor = servings / r.servings
  const clash = conflictingAllergens(r, allergies)
  const fav = isFavorite(r.id)

  const cover = (
    <div className="rtop">
      <PhotoPlaceholder tone={r.tone} src={r.photo} />
      <div className="btns">
        <button className="mobile-only" onClick={() => navigate(-1)} aria-label="Volver">
          <Icon name="left" />
        </button>
        <span className="spacer" />
        <Link to={`/chef?recipe=${r.id}`} aria-label="Adaptar con el chef">
          <Icon name="spark" />
        </Link>
        <button
          aria-label="Compartir"
          onClick={() => navigator.share?.({ title: r.title, url: location.href }).catch(() => {})}
        >
          <Icon name="share" />
        </button>
        <button
          className={fav ? 'on' : ''}
          aria-pressed={fav}
          aria-label="Favorito"
          onClick={() => toggleFavorite(r.id)}
        >
          <Icon name="heart" />
        </button>
      </div>
      {r.aiGenerated && (
        <span className="mark">
          <Icon name="spark" />
          Foto generada con IA
        </span>
      )}
    </div>
  )

  const header = (
    <>
      <h1 className="rt">{r.title}</h1>
      <div className="meta">
        <span className="star">
          <i>★</i> {decimal(r.rating)}
        </span>
        <span>{r.ratingCount} valoraciones</span>
        <span>{r.region}</span>
      </div>
      <div className="author">
        {r.official || !r.author ? (
          <span className="av lg ic">
            <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
          </span>
        ) : (
          <span className="av lg" style={{ background: r.author.color }}>
            {r.author.name[0]}
          </span>
        )}
        <div>
          <b>
            {r.official ? 'Tenique' : r.author?.name}
            {r.official && <Icon name="badge" />}
          </b>
          <span>{r.official ? 'Receta oficial del catálogo' : 'Cocinera de la comunidad'}</span>
        </div>
      </div>
      <div className="stats">
        <div>
          <Icon name="clock" />
          <b>{r.minutes} min</b>
          <small>Total</small>
        </div>
        <div>
          <Icon name="gauge" />
          <b>{DIFFICULTY_LABELS[r.difficulty]}</b>
          <small>Dificultad</small>
        </div>
        <div>
          <Icon name="users" />
          <b>{servings}</b>
          <small>Raciones</small>
        </div>
        <div>
          <Icon name="euro" />
          <b>≈ {euros(r.pricePerServing)}</b>
          <small>Por ración</small>
        </div>
      </div>
      {clash.length > 0 && (
        <div className="warn">
          <Icon name="alert" />
          <div>
            <b>Contiene {allergenList(clash).replace(/, ([^,]*)$/, ' y $1')}</b>
            Lo tienes marcado en tu perfil.
            <br />
            <Link to={`/chef?recipe=${r.id}`}>Adaptarla con el chef</Link>
          </div>
        </div>
      )}
    </>
  )

  const ingredients = (
    <>
      <div className="secth">
        <h3>Ingredientes</h3>
        <div className="stepper">
          <button onClick={() => setServings(Math.max(1, servings - 1))} aria-label="Menos raciones">
            <Icon name="minus" small />
          </button>
          <output>
            {servings} {servings > 1 ? 'raciones' : 'ración'}
          </output>
          <button onClick={() => setServings(Math.min(20, servings + 1))} aria-label="Más raciones">
            <Icon name="plus" small />
          </button>
        </div>
      </div>
      <ul className="ings">
        {r.ingredients.map((i) => (
          <li key={i.name}>
            <span className="q">{formatQuantity(i.quantity, i.unit, factor)}</span>
            <span>
              {i.name}
              {i.note && <small> {i.note}</small>}
            </span>
          </li>
        ))}
      </ul>
      <div className="cost">
        <span>Coste estimado</span>
        <span>
          <b>≈ {euros(r.pricePerServing * servings)}</b> · {euros(r.pricePerServing)}/ración
        </span>
      </div>
    </>
  )

  const method = (
    <>
      <div className="secth">
        <h3>Elaboración</h3>
      </div>
      <ol className="steps">
        {r.steps.map((s, j) => (
          <li key={j}>
            <small>Paso {j + 1}</small>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
      {r.aiGenerated && (
        <div className="ai">
          <Icon name="spark" small />
          <span>Texto redactado con IA y revisado por el equipo. La foto está generada con IA.</span>
        </div>
      )}
    </>
  )

  const actions = (className: string) => (
    <div className={`cta ${className}`}>
      <Link className="btn grow" to={`/cook/${r.id}?servings=${servings}`}>
        Empezar a cocinar
      </Link>
      <Link className="btn sec sq" to="/list" aria-label="Añadir a la lista">
        <Icon name="cart" />
      </Link>
    </div>
  )

  return (
    <div className="recipe fade">
      <div className="rgrid">
        {cover}
        <div className="sheet">
          {header}
          {actions('desktop-only')}
        </div>
      </div>
      <div className="rbody">
        <div className="ingcol">{ingredients}</div>
        <div>{method}</div>
      </div>
      {actions('mobile-only')}
    </div>
  )
}
