import { useEffect, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { recipeById } from '../recipes/data/sample-recipes'
import { formatQuantity } from '../recipes/domain/format'
import { useProfile } from '../profile/ProfileContext'
import { Icon } from '../../shared/ui/Icon'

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

export function CookingModePage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { householdServings } = useProfile()
  const r = recipeById(id)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState<Set<number>>(new Set())
  const screenOn = useKeepScreenOn()

  if (!r) return <Navigate to="/search" replace />

  const total = r.steps.length
  const current = r.steps[step]
  const factor = Number(params.get('servings') || householdServings) / r.servings
  const toggleDone = (j: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(j)) next.delete(j)
      else next.add(j)
      return next
    })

  return (
    <div className="cook fade">
      <header>
        <span>{r.title}</span>
        <Link className="x" to={`/recipe/${r.id}`} aria-label="Salir del modo cocina">
          <Icon name="x" />
        </Link>
      </header>
      <div className="segs">
        {r.steps.map((_, j) => (
          <i key={j} className={j <= step ? 'on' : ''} />
        ))}
      </div>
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
          <Link className="go" to={`/recipe/${r.id}`}>
            Terminar
          </Link>
        )}
      </nav>
    </div>
  )
}
