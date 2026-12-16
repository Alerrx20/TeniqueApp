import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { RECIPES, recipeById } from '../recipes/data/sample-recipes'
import { allergenList, conflictingAllergens, type Allergen, type Recipe } from '../recipes/domain/recipe'
import { RecipeRow } from '../recipes/ui/RecipeCard'
import { useProfile } from '../profile/ProfileContext'
import { RobotChef, type ChefState } from '../../shared/mascot/RobotChef'
import { Icon } from '../../shared/ui/Icon'
import { useSpeech } from './useSpeech'
import { ChefAnswerSkeleton } from '../../shared/ui/skeletons/PageSkeletons'

interface Message {
  from: 'user' | 'chef'
  text: string
  recipes?: Recipe[]
}

const SUGGESTIONS = ['¿Qué hay en mi nevera?', 'Recetas rápidas', 'Cocina canaria', 'Cena ligera', 'Un postre fácil']
const DAILY_LIMIT = 10

/**
 * Simulated answer until there is an AI backend:
 * looks for catalogue recipes compatible with the profile.
 */
function answer(question: string, allergies: Allergen[]): Message {
  const q = question.toLowerCase()
  const compatible = RECIPES.filter((r) => !conflictingAllergens(r, allergies).length)
  const matching = compatible.filter(
    (r) =>
      r.ingredients.some((i) => q.includes(i.name.split(' ')[0])) ||
      (q.includes('postre') && r.category === 'desserts') ||
      (q.includes('canaria') && r.region === 'Canarias') ||
      ((q.includes('ligera') || q.includes('rápida')) && r.minutes <= 30),
  )
  return {
    from: 'chef',
    text: matching.length
      ? 'Con tu perfil te propongo estas del catálogo:'
      : 'No encuentro nada exacto, pero estas encajan con tu perfil:',
    recipes: (matching.length ? matching : compatible).slice(0, 2),
  }
}

/** Opening messages when the chef is opened from a recipe ("Adaptar con el chef") */
function adaptRecipeIntro(recipe: Recipe, allergies: Allergen[]): Message[] {
  const clash = conflictingAllergens(recipe, allergies)
  return [
    { from: 'user', text: `Adapta “${recipe.title}” a mi perfil` },
    clash.length
      ? {
          from: 'chef',
          text: `Lleva ${allergenList(clash)}. Cuando esté conectada la IA te propondré sustitutos que mantengan la textura.`,
        }
      : {
          from: 'chef',
          text: 'Esta receta ya es compatible con tu perfil. Si quieres, te la preparo más rápida o para 2 raciones.',
        },
  ]
}

export function ChefPage() {
  const [params] = useSearchParams()
  const { allergies, name } = useProfile()
  const contextRecipe = recipeById(params.get('recipe') ?? undefined)
  const [chefState, setChefState] = useState<ChefState>('wave')
  const [messages, setMessages] = useState<Message[]>(() =>
    contextRecipe ? adaptRecipeIntro(contextRecipe, allergies) : [],
  )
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

  const send = (question: string) => {
    if (!question.trim() || !remaining) return
    setMessages((m) => [...m, { from: 'user', text: question }])
    setDraft('')
    setRemaining((n) => n - 1)
    setChefState('think')
    setPending(true)
    timers.current.push(
      window.setTimeout(() => {
        setMessages((m) => [...m, answer(question, allergies)])
        setPending(false)
        setChefState('talk')
      }, 1200),
      window.setTimeout(() => setChefState('perfect'), 3200),
      window.setTimeout(() => setChefState('idle'), 5200),
    )
  }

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
          etiquetas.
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
            <b style={{ width: `${remaining * 10}%` }} />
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
      <p className="legal">La IA puede equivocarse. Con alergias graves, revisa siempre las etiquetas.</p>
    </div>
  )
}
