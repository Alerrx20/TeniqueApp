import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useRecipes } from '../RecipesContext'
import { DIFFICULTY_LABELS, allergenList, conflictingAllergens } from '../domain/recipe'
import { approxPrice, euros, formatQuantity, ratingLabel } from '../domain/format'
import { useProfile } from '../../profile/ProfileContext'
import { useAuth } from '../../auth/AuthContext'
import { PhotoFailure, generatePhoto, uploadCataloguePhoto } from '../data/generatePhoto'
import { deleteImages } from '../../../shared/media/deleteImages'
import { AuthorAvatar } from '../ui/RecipeCard'
import { RecipeSkeleton } from '../../../shared/ui/skeletons/PageSkeletons'
import { PhotoPlaceholder } from '../../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../../shared/ui/Icon'

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

export function RecipePage() {
  const { id } = useParams()
  const { recipeById, loading, refresh } = useRecipes()
  const [photoState, setPhotoState] = useState<{ busy?: 'ai' | 'upload'; error?: string }>({})
  const fileInput = useRef<HTMLInputElement>(null)
  const r = recipeById(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const { allergies, householdServings, isFavorite, toggleFavorite } = useProfile()
  const [servings, setServings] = useState(householdServings)

  // A link to a recipe that is not in the cached copy yet (just published, or a draft)
  if (!r && loading) return <RecipeSkeleton />
  if (!r) return <Navigate to="/search" replace />

  const isMine = Boolean(user && r.authorId === user.id)
  const isAdmin = Boolean(user?.email && ADMIN_EMAILS.includes(user.email.toLowerCase()))
  /** Own recipes, and catalogue recipes for admins, can get a photo made with AI */
  const canMakePhoto = r.authorId ? isMine : isAdmin

  const changePhoto = async (busy: 'ai' | 'upload', change: () => Promise<unknown>) => {
    setPhotoState({ busy })
    const previous = r.photo
    try {
      await change()
      void deleteImages([previous])
      await refresh()
      setPhotoState({})
    } catch (err) {
      setPhotoState({ error: err instanceof PhotoFailure ? err.message : 'No se ha podido cambiar la foto.' })
    }
  }
  const makePhoto = () => changePhoto('ai', () => generatePhoto({ recipeId: r.id }))
  const uploadPhoto = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = ''
    if (!file) return
    const ai = confirm('¿Esta foto está hecha con IA?\n\nAceptar: sí, llevará la etiqueta «IA».\nCancelar: no, es una foto real.')
    await changePhoto('upload', () => uploadCataloguePhoto(r.id, file, ai))
  }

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
        {isMine && (
          <Link to={`/recipe/${r.id}/edit`} aria-label="Editar receta">
            <Icon name="edit" />
          </Link>
        )}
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
          <i>★</i> {ratingLabel(r.rating, r.ratingCount)}
        </span>
        {r.ratingCount > 0 && <span>{r.ratingCount} valoraciones</span>}
        {r.region && <span>{r.region}</span>}
      </div>
      {r.status === 'draft' && (
        <div className="warn">
          <Icon name="lock" />
          <div>
            <b>Borrador</b>
            Solo tú puedes verla. Publícala desde el editor cuando esté lista.
          </div>
        </div>
      )}
      {r.description && <p className="rdesc">{r.description}</p>}
      {canMakePhoto && (
        <div className="photo-ai">
          <button className="btn sm sec" disabled={Boolean(photoState.busy)} onClick={() => void makePhoto()}>
            <Icon name="spark" small />
            {photoState.busy === 'ai'
              ? 'Creando foto… (unos segundos)'
              : r.photo
                ? 'Rehacer foto con IA'
                : 'Crear foto con IA'}
          </button>
          {/* Authors upload theirs from the editor; the catalogue has none */}
          {!r.authorId && (
            <>
              <button
                className="btn sm sec"
                disabled={Boolean(photoState.busy)}
                onClick={() => fileInput.current?.click()}
              >
                <Icon name="camera" small />
                {photoState.busy === 'upload' ? 'Subiendo foto…' : 'Subir foto'}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => void uploadPhoto(e.target.files?.[0])}
              />
            </>
          )}
          {photoState.error && (
            <p className="form-error" role="alert">
              <Icon name="alert" small />
              {photoState.error}
            </p>
          )}
        </div>
      )}
      <div className="author">
        {r.official || !r.author ? (
          <span className="av lg ic">
            <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
          </span>
        ) : (
          <AuthorAvatar author={r.author} size="lg" />
        )}
        <div>
          <b>
            {r.official ? 'Tenique' : r.author?.name}
            {r.official && <Icon name="badge" />}
          </b>
          <span>{r.official ? 'Receta oficial del catálogo' : isMine ? 'Tu receta' : 'De la comunidad'}</span>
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
        {r.pricePerServing !== null && (
          <div>
            <Icon name="euro" />
            <b>{approxPrice(r.pricePerServing)}</b>
            <small>Por ración</small>
          </div>
        )}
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
        {r.ingredients.map((i, n) => (
          <li key={n}>
            <span className="q">{formatQuantity(i.quantity, i.unit, factor)}</span>
            <span>
              {i.name}
              {i.note && <small> {i.note}</small>}
            </span>
          </li>
        ))}
      </ul>
      {r.pricePerServing !== null && (
        <div className="cost">
          <span>Coste estimado</span>
          <span>
            <b>{approxPrice(r.pricePerServing, servings)}</b> · {euros(r.pricePerServing)}/ración
          </span>
        </div>
      )}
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
            {s.photo && <img className="stepphoto" src={s.photo} alt="" loading="lazy" decoding="async" />}
          </li>
        ))}
      </ol>
      {r.aiGenerated && r.official && (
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
