import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { useRecipes } from '../recipes/RecipesContext'
import { RecipeSkeleton } from '../../shared/ui/skeletons/PageSkeletons'
import { formatQuantity } from '../recipes/domain/format'
import { useProfile } from '../profile/ProfileContext'
import { Icon } from '../../shared/ui/Icon'
import { RobotChef, type ChefState } from '../../shared/mascot/RobotChef'
import { TimerCard, TimerPill } from '../../shared/ui/Timer'
import { useTimers, type TimersApi } from '../../shared/timers/useTimers'
import { formatDurationLabel, parseDurations } from './timers/parseDurations'

/** Keeps the screen on while cooking (Screen Wake Lock API) */
function useKeepScreenOn() {
  const [active, setActive] = useState(false)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen')
        setActive(Boolean(lock))
      } catch {
        setActive(false)
      }
    }
    const onVisible = () => document.visibilityState === 'visible' && request()
    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => {})
    }
  }, [])
  return active
}

/** Short tip from the chef for the central panel, depending on what is going on */
function chefTip(state: ChefState, isLast: boolean) {
  if (state === 'perfect') return '¡Tiempo! Revisa la olla antes de seguir.'
  if (state === 'stir') return 'Yo vigilo el tiempo. Puedes pasar de paso y te aviso al terminar.'
  if (isLast) return 'Último paso. ¡Ya casi está!'
  return 'Si un paso lleva tiempo, pon un temporizador aquí.'
}

/** Timer area of the step: its timers, a one-tap timer per duration found in the text, and a manual timer */
function StepTimers({ step, text, timersApi }: { step: number; text: string; timersApi: TimersApi }) {
  const { timers, now, start } = timersApi
  const [manual, setManual] = useState(5)
  const detected = useMemo(() => parseDurations(text), [text])
  const own = timers.filter((t) => t.tag === step)
  const label = (seconds: number) => `Paso ${step + 1} · ${formatDurationLabel(seconds)}`

  return (
    <div className="step-timers">
      {own.map((t) => (
        <TimerCard key={t.id} timer={t} now={now} actions={timersApi} />
      ))}
      {own.length === 0 && (
        <div className="timer-head">
          <Icon name="timer" small />
          <span>Temporizador</span>
        </div>
      )}
      {detected.length > 0 && own.length === 0 && (
        <div className="quick">
          {detected.map((d) => (
            <button key={d.seconds} className="btn sm" onClick={() => start(d.seconds, label(d.seconds), step)}>
              <Icon name="play" small />
              Iniciar {d.label}
            </button>
          ))}
        </div>
      )}
      <div className="manual" role="group" aria-label="Temporizador manual">
        <button onClick={() => setManual((m) => Math.max(1, m - 1))} aria-label="Un minuto menos">
          <Icon name="minus" small />
        </button>
        <output>{manual} min</output>
        <button onClick={() => setManual((m) => Math.min(180, m + 1))} aria-label="Un minuto más">
          <Icon name="plus" small />
        </button>
        <button className="add-timer" onClick={() => start(manual * 60, label(manual * 60), step)}>
          {own.length ? 'Otro' : 'Iniciar'}
        </button>
      </div>
    </div>
  )
}

export function CookingModePage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { householdServings } = useProfile()
  const { recipeById, loading } = useRecipes()
  const r = recipeById(id)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState<Set<number>>(new Set())
  const screenOn = useKeepScreenOn()
  const timersApi = useTimers()
  const navigate = useNavigate()

  // Direct link to a recipe that is not in the cached copy yet: wait for the server
  if (!r && loading) return <RecipeSkeleton />
  if (!r) return <Navigate to="/search" replace />

  const total = r.steps.length
  const current = r.steps[step]
  const factor = Number(params.get('servings') || householdServings) / r.servings
  const { timers, now } = timersApi
  const others = timers.filter((t) => t.tag !== step)
  const chefState: ChefState = timers.some((t) => t.status === 'done')
    ? 'perfect'
    : timers.some((t) => t.status === 'running')
      ? 'stir'
      : step === total - 1
        ? 'serve'
        : 'idle'
  /*
   * Leave cooking mode by going back in history (we came from the recipe), so the
   * recipe's own back button doesn't return here. If cooking mode was opened directly
   * (shared link, reload), replace it with the recipe instead.
   */
  const exit = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(`/recipe/${r.id}`, { replace: true })
  }
  const toggleDone = (j: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(j)) next.delete(j)
      else next.add(j)
      return next
    })

  return (
    <div className="cook dark-scope fade">
      <header>
        <span>{r.title}</span>
        <button className="x" onClick={exit} aria-label="Salir del modo cocina">
          <Icon name="x" />
        </button>
      </header>
      <div className="segs">
        {r.steps.map((_, j) => (
          <i key={j} className={j <= step ? 'on' : ''} />
        ))}
      </div>
      {others.length > 0 && (
        <div className="timer-tray" aria-label="Temporizadores de otros pasos">
          {others.map((t) => (
            <TimerPill key={t.id} timer={t} now={now} onClick={() => t.tag !== undefined && setStep(t.tag)} />
          ))}
        </div>
      )}
      <div className="body">
        <div className="lbl">
          Paso {step + 1} de {total}
        </div>
        <div className="stp">{current.text}</div>
        {current.ingredients.length > 0 && (
          <div className="ci">
            {current.ingredients.map((j) => {
              const ing = r.ingredients[j]
              return (
                <button key={j} className={done.has(j) ? 'done' : ''} onClick={() => toggleDone(j)}>
                  <span className="box">{done.has(j) && <Icon name="check" />}</span>
                  {formatQuantity(ing.quantity, ing.unit, factor)} de {ing.name}
                </button>
              )
            })}
          </div>
        )}
        <section className="cook-panel">
          <div className="cook-chef">
            <RobotChef state={chefState} />
            <p>{chefTip(chefState, step === total - 1)}</p>
          </div>
          <StepTimers key={step} step={step} text={current.text} timersApi={timersApi} />
        </section>
      </div>
      {screenOn && (
        <p className="wake">
          <Icon name="lock" small />
          La pantalla seguirá encendida mientras cocinas
        </p>
      )}
      <nav>
        <button onClick={() => setStep(step - 1)} disabled={step === 0}>
          Atrás
        </button>
        {step < total - 1 ? (
          <button className="go" onClick={() => setStep(step + 1)}>
            Siguiente paso
          </button>
        ) : (
          <button className="go" onClick={exit}>
            Terminar
          </button>
        )}
      </nav>
    </div>
  )
}
