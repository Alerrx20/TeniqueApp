import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { useRecipes } from '../RecipesContext'
import { RecipeFailure, toneFor, type RecipeDraft } from '../data/recipesRepository'
import {
  ALLERGENS,
  ALLERGEN_LABELS,
  CATEGORY_LABELS,
  DIET_LABELS,
  DIFFICULTY_LABELS,
  UNITS,
  type Allergen,
  type Category,
  type Diet,
  type Difficulty,
  type Recipe,
  type RecipeStatus,
  type Unit,
} from '../domain/recipe'
import { UploadFailure, uploadImage } from '../../../shared/media/uploadImage'
import { PhotoFailure, generatePhoto } from '../data/generatePhoto'
import { deleteImages } from '../../../shared/media/deleteImages'
import { PhotoPlaceholder } from '../../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../../shared/ui/Icon'
import { RecipeSkeleton } from '../../../shared/ui/skeletons/PageSkeletons'

/** Unit names as the editor's dropdown shows them */
const UNIT_OPTIONS: Record<Unit, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  unit: 'unidad',
  tsp: 'cdta',
  bunch: 'manojo',
  pinch: 'pizca',
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[]
const DIFFICULTIES = Object.keys(DIFFICULTY_LABELS) as Difficulty[]
const DIETS = Object.keys(DIET_LABELS) as Diet[]

/** Rows as typed: numbers stay text until saving, so "1,5" or an empty box are fine while editing */
interface IngredientInput {
  quantity: string
  unit: Unit
  name: string
  note: string
}

interface StepInput {
  text: string
  photo?: string
}

const emptyIngredient = (): IngredientInput => ({ quantity: '', unit: 'g', name: '', note: '' })

const toNumber = (text: string) => Number(text.replace(',', '.').trim())

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/**
 * Which ingredients a step uses, so cooking mode can highlight them:
 * an ingredient counts when the main word of its name appears in the step.
 */
function ingredientsInStep(text: string, ingredients: { name: string }[]): number[] {
  const step = normalize(text)
  return ingredients.flatMap((i, n) => {
    const word = normalize(i.name)
      .split(/\s+/)
      .find((w) => w.length > 2)
    return word && step.includes(word.replace(/s$/, '')) ? [n] : []
  })
}

function initialState(r?: Recipe) {
  return {
    title: r?.title ?? '',
    description: r?.description ?? '',
    region: r?.region ?? '',
    category: r?.category ?? ('mains' as Category),
    minutes: r ? String(r.minutes) : '',
    difficulty: r?.difficulty ?? ('easy' as Difficulty),
    servings: r?.servings ?? 4,
    price: r?.pricePerServing != null ? String(r.pricePerServing).replace('.', ',') : '',
    diets: r?.diets ?? [],
    allergens: r?.allergens ?? [],
    photo: r?.photo,
    /** The cover was made with AI (shown as a label on the recipe) */
    aiGenerated: r?.aiGenerated ?? false,
    ingredients: r?.ingredients.length
      ? r.ingredients.map((i) => ({
          quantity: String(i.quantity).replace('.', ','),
          unit: i.unit,
          name: i.name,
          note: i.note ?? '',
        }))
      : [emptyIngredient(), emptyIngredient(), emptyIngredient()],
    // Step photos are kept as they are (the editor does not change them yet)
    steps: r?.steps.length ? r.steps.map((s): StepInput => ({ text: s.text, photo: s.photo })) : [{ text: '' }, { text: '' }],
  }
}

type FormState = ReturnType<typeof initialState>

/** /recipe/new and /recipe/:id/edit */
export function RecipeEditorPage() {
  const { id } = useParams()
  const { user, enabled, loading: authLoading } = useAuth()
  const { recipeById, loading } = useRecipes()
  const recipe = id ? recipeById(id) : undefined

  if (!enabled)
    return (
      <EditorMessage
        title="Crear recetas llegará pronto"
        text="Las cuentas aún no están activadas en esta versión."
      />
    )
  if (authLoading || (id && !recipe && loading)) return <RecipeSkeleton />
  if (!user)
    return (
      <EditorMessage title="Inicia sesión para crear recetas" text="Tus recetas se guardan en tu cuenta.">
        <Link className="btn sm" to="/login" state={{ from: id ? `/recipe/${id}/edit` : '/recipe/new' }}>
          Entrar
        </Link>
      </EditorMessage>
    )
  if (id && (!recipe || recipe.authorId !== user.id)) return <Navigate to={id ? `/recipe/${id}` : '/'} replace />

  // key: a fresh form when moving from one recipe to another
  return <EditorForm key={id ?? 'new'} recipe={recipe} />
}

function EditorMessage({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="inner fade">
      <div className="empty">
        <h1 className="lt">{title}</h1>
        <p className="sub">{text}</p>
        {children}
      </div>
    </div>
  )
}

function EditorForm({ recipe }: { recipe?: Recipe }) {
  const navigate = useNavigate()
  const { save, remove } = useRecipes()
  const [form, setForm] = useState<FormState>(() => initialState(recipe))
  const [busy, setBusy] = useState<'save' | 'photo' | 'ai' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  /** Photos that came or went while editing: on leaving, the server deletes the ones no recipe uses */
  const touchedPhotos = useRef(new Set<string | undefined>())
  useEffect(() => {
    const photos = touchedPhotos.current
    return () => void deleteImages(photos)
  }, [])

  const setPhoto = (photo: string | undefined, aiGenerated: boolean) => {
    touchedPhotos.current.add(form.photo).add(photo)
    setForm((f) => ({ ...f, photo, aiGenerated }))
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const setIngredient = (n: number, patch: Partial<IngredientInput>) =>
    set(
      'ingredients',
      form.ingredients.map((i, k) => (k === n ? { ...i, ...patch } : i)),
    )
  const setStep = (n: number, text: string) =>
    set(
      'steps',
      form.steps.map((s, k) => (k === n ? { ...s, text } : s)),
    )

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setBusy('photo')
    setError(null)
    try {
      const url = await uploadImage(file, 'recipe')
      setPhoto(url, false)
    } catch (err) {
      setError(err instanceof UploadFailure ? err.message : 'No se ha podido subir la foto.')
    } finally {
      setBusy(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const aiPhoto = async () => {
    if (form.title.trim().length < 3) {
      setError('Ponle un título a la receta antes de crear la foto.')
      return
    }
    setBusy('ai')
    setError(null)
    try {
      const url = await generatePhoto({
        title: form.title,
        description: form.description,
        ingredients: form.ingredients.map((i) => i.name.trim()).filter(Boolean),
        steps: form.steps.map((s) => s.text.trim()).filter(Boolean),
      })
      setPhoto(url, true)
    } catch (err) {
      setError(err instanceof PhotoFailure ? err.message : 'No se ha podido crear la foto.')
    } finally {
      setBusy(null)
    }
  }

  /** Checks the form and turns it into what the server stores; returns an error message instead when something is off */
  function toDraft(status: RecipeStatus): RecipeDraft | string {
    const title = form.title.trim()
    if (title.length < 3) return 'Ponle un título de al menos 3 letras.'
    const minutes = toNumber(form.minutes)
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return 'Indica el tiempo total en minutos.'
    const price = form.price.trim() ? toNumber(form.price) : null
    if (price !== null && (!Number.isFinite(price) || price < 0 || Math.round(price * 100) / 100 > 9999.99))
      return 'El coste por ración tiene que ser un número, como 1,50.'

    const rows = form.ingredients.filter((i) => i.name.trim() || i.quantity.trim())
    const ingredients: RecipeDraft['ingredients'] = []
    for (const i of rows) {
      const quantity = Math.round(toNumber(i.quantity) * 100) / 100
      if (!i.name.trim()) return 'Falta el nombre de algún ingrediente.'
      if (!Number.isFinite(quantity) || quantity < 0.01 || quantity > 999999.99)
        return `Indica la cantidad de “${i.name.trim()}” (un número mayor que 0).`
      ingredients.push({ quantity, unit: i.unit, name: i.name.trim(), note: i.note.trim() || undefined })
    }
    const steps = form.steps
      .map((s) => ({ ...s, text: s.text.trim() }))
      .filter((s) => s.text)
      .map((s) => ({ text: s.text, photo: s.photo, ingredients: ingredientsInStep(s.text, ingredients) }))

    if (status === 'published' && (!ingredients.length || !steps.length))
      return 'Para publicarla añade al menos un ingrediente y un paso.'

    return {
      title,
      description: form.description,
      region: form.region,
      category: form.category,
      minutes,
      difficulty: form.difficulty,
      servings: form.servings,
      pricePerServing: price === null ? null : Math.round(price * 100) / 100,
      diets: form.diets,
      allergens: form.allergens,
      aiGenerated: form.aiGenerated,
      tone: recipe?.tone ?? toneFor(title),
      photo: form.photo,
      status,
      ingredients,
      steps,
    }
  }

  const submit = async (status: RecipeStatus) => {
    const draft = toDraft(status)
    if (typeof draft === 'string') {
      setError(draft)
      return
    }
    setBusy('save')
    setError(null)
    try {
      const savedId = await save(recipe?.id ?? null, draft)
      navigate(`/recipe/${savedId}`, { replace: true })
    } catch (err) {
      setError(err instanceof RecipeFailure ? err.message : 'No se ha podido guardar la receta.')
      setBusy(null)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void submit(recipe?.status ?? 'draft')
  }

  const onDelete = async () => {
    if (!recipe || !confirm('¿Borrar esta receta? No se puede deshacer.')) return
    setBusy('delete')
    try {
      await remove(recipe.id)
      for (const url of [recipe.photo, ...recipe.steps.map((s) => s.photo)]) touchedPhotos.current.add(url)
      navigate('/my-kitchen', { replace: true })
    } catch (err) {
      setError(err instanceof RecipeFailure ? err.message : 'No se ha podido borrar la receta.')
      setBusy(null)
    }
  }

  const published = recipe?.status === 'published'
  const tone = recipe?.tone ?? toneFor(form.title)

  return (
    <form className="inner fade editor" onSubmit={onSubmit}>
      <div className="ed-head">
        <button type="button" className="ed-back" onClick={() => navigate(-1)} aria-label="Volver">
          <Icon name="left" />
        </button>
        <h1 className="lt">{recipe ? 'Editar receta' : 'Nueva receta'}</h1>
      </div>
      {recipe && (
        <p className="sub">{published ? 'Publicada: los cambios se verán al guardar.' : 'Borrador: solo tú la ves.'}</p>
      )}

      <section className="pf-card ed-photo">
        <PhotoPlaceholder tone={tone} src={form.photo} />
        {form.aiGenerated && form.photo && (
          <small className="ed-tip">Foto creada con IA: en la receta se verá la etiqueta «Foto generada con IA».</small>
        )}
        <div className="ed-photo-actions">
          <button
            type="button"
            className="btn sm sec"
            disabled={busy !== null}
            onClick={() => fileInput.current?.click()}
          >
            <Icon name="camera" small />
            {busy === 'photo' ? 'Subiendo…' : form.photo ? 'Cambiar foto' : 'Añadir foto'}
          </button>
          <button type="button" className="btn sm sec" disabled={busy !== null} onClick={() => void aiPhoto()}>
            <Icon name="spark" small />
            {busy === 'ai' ? 'Creando foto… (unos segundos)' : 'Crear foto con IA'}
          </button>
          {form.photo && (
            <button
              type="button"
              className="btn sm sec"
              disabled={busy !== null}
              onClick={() => setPhoto(undefined, false)}
            >
              Quitar
            </button>
          )}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void pickPhoto(e.target.files?.[0])}
        />
      </section>

      <section className="pf-card pf-form">
        <label className="field">
          <span>Título</span>
          <input
            value={form.title}
            maxLength={120}
            required
            placeholder="Ej.: Potaje de berros de la abuela"
            onChange={(e) => set('title', e.target.value)}
          />
        </label>
        <label className="field">
          <span>Descripción (opcional)</span>
          <textarea
            value={form.description}
            maxLength={500}
            rows={2}
            placeholder="Una o dos frases: de dónde viene, cuándo la haces…"
            onChange={(e) => set('description', e.target.value)}
          />
        </label>

        <div className="field">
          <span>Tipo de plato</span>
          <div className="segc" role="radiogroup" aria-label="Tipo de plato">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={form.category === c}
                aria-selected={form.category === c}
                onClick={() => set('category', c)}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        <div className="ed-grid">
          <label className="field">
            <span>Tiempo total (min)</span>
            <input
              inputMode="numeric"
              value={form.minutes}
              placeholder="45"
              onChange={(e) => set('minutes', e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <label className="field">
            <span>Coste por ración (€, opcional)</span>
            <input
              inputMode="decimal"
              value={form.price}
              placeholder="1,50"
              onChange={(e) => set('price', e.target.value.replace(/[^\d.,]/g, ''))}
            />
          </label>
          <label className="field">
            <span>Región (opcional)</span>
            <input
              value={form.region}
              maxLength={60}
              placeholder="Canarias"
              onChange={(e) => set('region', e.target.value)}
            />
          </label>
          <div className="field">
            <span id="ed-servings">Raciones</span>
            <div className="stepper" role="group" aria-labelledby="ed-servings">
              <button
                type="button"
                aria-label="Menos raciones"
                disabled={form.servings <= 1}
                onClick={() => set('servings', form.servings - 1)}
              >
                <Icon name="minus" small />
              </button>
              <output aria-live="polite">{form.servings}</output>
              <button
                type="button"
                aria-label="Más raciones"
                disabled={form.servings >= 50}
                onClick={() => set('servings', form.servings + 1)}
              >
                <Icon name="plus" small />
              </button>
            </div>
          </div>
        </div>

        <div className="field">
          <span>Dificultad</span>
          <div className="segc" role="radiogroup" aria-label="Dificultad">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={form.difficulty === d}
                aria-selected={form.difficulty === d}
                onClick={() => set('difficulty', d)}
              >
                {DIFFICULTY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Dieta</span>
          <div className="pf-chips">
            {DIETS.map((d) => (
              <button
                key={d}
                type="button"
                className={`chip${form.diets.includes(d) ? ' on' : ''}`}
                aria-pressed={form.diets.includes(d)}
                onClick={() => set('diets', toggleIn(form.diets, d))}
              >
                {form.diets.includes(d) && <Icon name="check" small />}
                {DIET_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Alérgenos que lleva</span>
          <small>Avisamos a quien los tenga en su perfil. Márcalos con cuidado.</small>
          <div className="pf-chips">
            {ALLERGENS.map((a: Allergen) => (
              <button
                key={a}
                type="button"
                className={`chip${form.allergens.includes(a) ? ' on' : ''}`}
                aria-pressed={form.allergens.includes(a)}
                onClick={() => set('allergens', toggleIn(form.allergens, a))}
              >
                {form.allergens.includes(a) && <Icon name="check" small />}
                {ALLERGEN_LABELS[a]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pf-card pf-form">
        <h2>Ingredientes</h2>
        <p className="sub">Para {form.servings} raciones. Al cocinar se recalculan solos.</p>
        <ol className="ed-ings">
          {form.ingredients.map((i, n) => (
            <li key={n}>
              <input
                className="ed-q"
                inputMode="decimal"
                aria-label={`Cantidad del ingrediente ${n + 1}`}
                placeholder="200"
                value={i.quantity}
                onChange={(e) => setIngredient(n, { quantity: e.target.value.replace(/[^\d.,]/g, '') })}
              />
              <select
                aria-label={`Unidad del ingrediente ${n + 1}`}
                value={i.unit}
                onChange={(e) => setIngredient(n, { unit: e.target.value as Unit })}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_OPTIONS[u]}
                  </option>
                ))}
              </select>
              <input
                className="ed-name"
                aria-label={`Ingrediente ${n + 1}`}
                placeholder="garbanzos cocidos"
                maxLength={120}
                value={i.name}
                onChange={(e) => setIngredient(n, { name: e.target.value })}
              />
              <input
                className="ed-note"
                aria-label={`Nota del ingrediente ${n + 1}`}
                placeholder="nota (opcional)"
                maxLength={120}
                value={i.note}
                onChange={(e) => setIngredient(n, { note: e.target.value })}
              />
              <button
                type="button"
                className="ed-del"
                aria-label={`Quitar ingrediente ${n + 1}`}
                onClick={() =>
                  set(
                    'ingredients',
                    form.ingredients.filter((_, k) => k !== n),
                  )
                }
              >
                <Icon name="x" small />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn sm sec ed-add"
          disabled={form.ingredients.length >= 100}
          onClick={() => set('ingredients', [...form.ingredients, emptyIngredient()])}
        >
          <Icon name="plus" small />
          Añadir ingrediente
        </button>
      </section>

      <section className="pf-card pf-form">
        <h2>Elaboración</h2>
        <ol className="ed-steps">
          {form.steps.map((s, n) => (
            <li key={n}>
              <small>Paso {n + 1}</small>
              <textarea
                rows={3}
                maxLength={2000}
                aria-label={`Paso ${n + 1}`}
                placeholder={n === 0 ? 'Ej.: Sofríe la cebolla picada 10 minutos a fuego medio.' : ''}
                value={s.text}
                onChange={(e) => setStep(n, e.target.value)}
              />
              <button
                type="button"
                className="ed-del"
                aria-label={`Quitar paso ${n + 1}`}
                onClick={() =>
                  set(
                    'steps',
                    form.steps.filter((_, k) => k !== n),
                  )
                }
              >
                <Icon name="x" small />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn sm sec ed-add"
          disabled={form.steps.length >= 100}
          onClick={() => set('steps', [...form.steps, { text: '' }])}
        >
          <Icon name="plus" small />
          Añadir paso
        </button>
        <small className="ed-tip">Si escribes los minutos (“cuece 20 minutos”), el modo cocina te pondrá un temporizador.</small>
      </section>

      {error && (
        <p className="form-error ed-error" role="alert">
          <Icon name="alert" small />
          {error}
        </p>
      )}

      <div className="ed-actions">
        {published ? (
          <>
            <button className="btn" disabled={busy !== null}>
              {busy === 'save' ? 'Guardando…' : 'Guardar cambios'}
            </button>
            <button
              type="button"
              className="btn sec"
              disabled={busy !== null}
              onClick={() => void submit('draft')}
            >
              Despublicar
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              onClick={() => void submit('published')}
            >
              {busy === 'save' ? 'Guardando…' : 'Publicar'}
            </button>
            <button className="btn sec" disabled={busy !== null}>
              Guardar borrador
            </button>
          </>
        )}
        {recipe && (
          <button type="button" className="btn sec ed-remove" disabled={busy !== null} onClick={() => void onDelete()}>
            Borrar
          </button>
        )}
      </div>
    </form>
  )
}
