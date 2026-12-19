import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useRecipes } from '../recipes/RecipesContext'
import { allergenList, conflictingAllergens, type Allergen, type Recipe } from '../recipes/domain/recipe'
import { RecipeRow } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { useAuth } from '../auth/AuthContext'
import { isBackendEnabled } from '../../shared/lib/supabase'
import { RobotChef, type ChefState } from '../../shared/mascot/RobotChef'
import { Icon } from '../../shared/ui/Icon'
import { useSpeech } from './useSpeech'
import { ChefAnswerSkeleton } from '../../shared/ui/skeletons/PageSkeletons'
import { askChef, ChefFailure, DAILY_LIMIT, remainingToday } from './askChef'

/** Shown next to the chat: what leaves the app when the user asks something */
const AI_NOTICE = (
  <>
    Tus mensajes, tu dieta y tus alergias se envían a Google para responderte.{' '}
    <Link to="/privacy">Más información</Link>
  </>
)

interface Message {
  from: 'user' | 'chef'
  text: string
  recipes?: Recipe[]
  /** Error shown in the chat, not sent back to the AI */
  failed?: boolean
}

const SUGGESTIONS = ['¿Qué hay en mi nevera?', 'Recetas rápidas', 'Cocina canaria', 'Cena ligera', 'Un postre fácil']

/**
 * Offline answer for guests (the AI needs an account):
 * looks for catalogue recipes compatible with the profile.
 */
function localAnswer(question: string, allergies: Allergen[], catalogue: Recipe[]): Message {
  const q = question.toLowerCase()
  const compatible = catalogue.filter((r) => !conflictingAllergens(r, allergies).length)
  const matching = compatible.filter(
    (r) =>
      r.ingredients.some((i) => q.includes(i.name.split(' ')[0])) ||
      (q.includes('postre') && r.category === 'desserts') ||
      (q.includes('canaria') && r.region === 'Canarias') ||
      ((q.includes('ligera') || q.includes('rápida')) && r.minutes <= 30),
  )
  const intro = isBackendEnabled ? 'Inicia sesión para hablar con el Chef IA. Mientras, ' : ''
  return {
    from: 'chef',
    text: matching.length
      ? `${intro}${intro ? 'te' : 'Te'} propongo estas del catálogo:`
      : `${intro}${intro ? 'estas' : 'Estas'} encajan con tu perfil:`,
    recipes: (matching.length ? matching : compatible).slice(0, 2),
  }
}

/** Catalogue recipes the chef suggested, dropping any that clash with the profile's allergies */
const safeRecipes = (ids: string[], allergies: Allergen[], catalogue: Recipe[]) =>
  ids.map((id) => catalogue.find((r) => r.id === id)).filter((r): r is Recipe => Boolean(r) && !conflictingAllergens(r!, allergies).length)

/** Opening question when the chef is opened from a recipe ("Adaptar con el chef") */
const adaptQuestion = (recipe: Recipe) => `Adapta “${recipe.title}” a mi perfil`

/** Guest version of the opening answer, without AI */
function adaptRecipeLocal(recipe: Recipe, allergies: Allergen[]): Message {
  const clash = conflictingAllergens(recipe, allergies)
  return clash.length
    ? {
        from: 'chef',
        text: `Lleva ${allergenList(clash)}. Inicia sesión y te propondré sustitutos que mantengan la textura.`,
      }
    : {
        from: 'chef',
        text: 'Esta receta ya es compatible con tu perfil. Inicia sesión y te la preparo más rápida o para 2 raciones.',
      }
}

export function ChefPage() {
  const [params] = useSearchParams()
  const { allergies, diets, name } = useProfile()
  const { user, loading: authLoading } = useAuth()
  const userId = user?.id ?? null
  /** Answers come from Gemini (signed in) or from the local catalogue (guest) */
  const aiEnabled = isBackendEnabled && Boolean(userId)
  const { published, recipeById } = useRecipes()
  const contextRecipe = recipeById(params.get('recipe') ?? undefined)
  const [chefState, setChefState] = useState<ChefState>('wave')
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [remaining, setRemaining] = useState(DAILY_LIMIT)
  /** Waiting for the chef's answer (shows the answer skeleton) */
  const [pending, setPending] = useState(false)
  const timers = useRef<number[]>([])
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, pending])

  // Messages left today live in the account
  useEffect(() => {
    if (!aiEnabled || !userId) return
    let cancelled = false
    void remainingToday(userId).then((n) => !cancelled && setRemaining(n))
    return () => {
      cancelled = true
    }
  }, [aiEnabled, userId])

  const reply = (message: Message) => {
    setMessages((m) => [...m, message])
    setPending(false)
    setChefState('talk')
    timers.current.push(
      window.setTimeout(() => setChefState('perfect'), 2000),
      window.setTimeout(() => setChefState('idle'), 4000),
    )
  }

  const send = (question: string, recipe?: Recipe) => {
    if (!question.trim() || !remaining || pending) return
    const history = [...messages, { from: 'user' as const, text: question }]
    setMessages(history)
    setDraft('')
    setChefState('think')
    setPending(true)

    if (!aiEnabled) {
      setRemaining((n) => n - 1)
      timers.current.push(window.setTimeout(() => reply(localAnswer(question, allergies, published)), 1200))
      return
    }

    askChef({
      messages: history.filter((m) => !m.failed).map(({ from, text }) => ({ from, text })),
      allergies,
      diets,
      recipe: recipe ?? contextRecipe,
      catalogue: published,
    })
      .then((answer) => {
        setRemaining(answer.remaining)
        reply({ from: 'chef', text: answer.reply, recipes: safeRecipes(answer.recipeIds, allergies, published) })
      })
      .catch((err: unknown) => {
        if (err instanceof ChefFailure && err.remaining !== undefined) setRemaining(err.remaining)
        reply({
          from: 'chef',
          failed: true,
          text: err instanceof ChefFailure ? err.message : 'No he podido responderte. Inténtalo de nuevo.',
        })
      })
  }

  // Opened from a recipe: once the session is known, ask the AI to adapt it (once, also under StrictMode)
  const adaptAsked = useRef(false)
  useEffect(() => {
    if (authLoading || !contextRecipe || adaptAsked.current) return
    adaptAsked.current = true
    if (aiEnabled) send(adaptQuestion(contextRecipe), contextRecipe)
    else setMessages([{ from: 'user', text: adaptQuestion(contextRecipe) }, adaptRecipeLocal(contextRecipe, allergies)])
  }, [authLoading, aiEnabled, contextRecipe])

  const speech = useSpeech({
    onStart: () => setChefState('listen'),
    onText: (text) => setDraft(text),
    onEnd: () => setChefState((s) => (s === 'listen' ? 'idle' : s)),
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send(draft)
  }

  const suggestions = (
    <div className="sugg">
      {SUGGESTIONS.map((s) => (
        <button key={s} onClick={() => send(s)}>
          {s}
        </button>
      ))}
    </div>
  )

  const composer = (
    <form className="composer" onSubmit={onSubmit}>
      <input
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value)
          if (chefState === 'idle' || chefState === 'wave') setChefState('listen')
        }}
        onBlur={() => chefState === 'listen' && !speech.listening && setChefState('idle')}
        placeholder={remaining ? 'Pregúntame o pide una receta…' : 'Vuelves a tener mensajes a las 00:00'}
        disabled={!remaining}
        aria-label="Mensaje al chef"
      />
      {speech.supported && (
        <button
          type="button"
          className={`mic${speech.listening ? ' on' : ''}`}
          aria-label={speech.listening ? 'Dejar de escuchar' : 'Hablar'}
          aria-pressed={speech.listening}
          onClick={speech.toggle}
          disabled={!remaining}
        >
          <Icon name="mic" />
        </button>
      )}
      <button className={`send${draft.trim() ? ' ready' : ''}`} aria-label="Enviar">
        <Icon name="send" />
      </button>
    </form>
  )

  if (messages.length === 0) {
    return (
      <div className="chefhome fade">
        <p className="hello">Hola{name && ` ${name}`}</p>
        <h1 className="lt">Chef IA</h1>
        <p className="sub">¿Qué cocinamos hoy?</p>
        <div className="glow">
          <RobotChef state={chefState} />
        </div>
        {composer}
        <p className="sugg-label">Sugerencias</p>
        {suggestions}
        <p className="legal">
          {remaining} de {DAILY_LIMIT} mensajes hoy · La IA puede equivocarse. Con alergias graves, revisa siempre las
          etiquetas. {AI_NOTICE}
        </p>
      </div>
    )
  }

  return (
    <div className="chefwrap fade">
      <div className="chefbar">
        <RobotChef state={chefState} className="chefstage" />
        <div>
          <b>Chef IA</b>
          <span>{allergies.length ? `Usa tu perfil: sin ${allergenList(allergies)}` : 'Usa tu perfil'}</span>
        </div>
        <div className="usage">
          {remaining} de {DAILY_LIMIT} hoy
          <i>
            <b style={{ width: `${(remaining / DAILY_LIMIT) * 100}%` }} />
          </i>
        </div>
      </div>

      <div className="thread" aria-live="polite">
        {messages.map((m, i) =>
          m.from === 'user' ? (
            <div key={i} className="u">
              {m.text}
            </div>
          ) : (
            <div key={i} className="b">
              <p>{m.text}</p>
              {m.recipes?.map((r) => (
                <RecipeRow key={r.id} recipe={r} />
              ))}
            </div>
          ),
        )}
        {pending && <ChefAnswerSkeleton />}
        <div ref={end} />
      </div>

      {suggestions}
      {composer}
      <p className="legal">La IA puede equivocarse. Con alergias graves, revisa siempre las etiquetas. {AI_NOTICE}</p>
    </div>
  )
}
