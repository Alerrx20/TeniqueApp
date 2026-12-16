import { Link, useNavigate } from 'react-router'
import { ALLERGENS, ALLERGEN_LABELS } from '../recipes/domain/recipe'
import { useProfile } from './ProfileContext'
import { Icon } from '../../shared/ui/Icon'
import { RobotChef } from '../../shared/mascot/RobotChef'

/** Onboarding, step 1: allergies */
export function OnboardingPage() {
  const { allergies, toggleAllergy, signedIn, healthConsent } = useProfile()
  const navigate = useNavigate()

  return (
    <div className="ob fade">
      <div className="top">
        <button onClick={() => navigate(-1)} aria-label="Volver">
          <Icon name="left" />
        </button>
        <Link to="/">Saltar</Link>
      </div>
      <div className="segs">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={n === 1 ? 'on' : ''} />
        ))}
      </div>
      <div className="ob-header">
        <div>
          <h1 className="lt">¿Tienes alguna alergia?</h1>
          <p className="sub">Ocultaremos las recetas que las lleven y el chef nunca te las propondrá.</p>
        </div>
        <RobotChef state="alert" size="112px" />
      </div>
      <div className="list">
        {ALLERGENS.map((a) => {
          const on = allergies.includes(a)
          return (
            <button key={a} aria-pressed={on} onClick={() => toggleAllergy(a)}>
              {ALLERGEN_LABELS[a]}
              <span className="ck">{on && <Icon name="check" />}</span>
            </button>
          )
        })}
      </div>
      <footer>
        <Link className="btn block" to="/">
          Continuar
        </Link>
        <p className="fine">
          <Icon name="lock" small />
          {signedIn && healthConsent
            ? 'Datos de salud guardados en tu cuenta, solo visibles para ti, para filtrar recetas'
            : 'Datos de salud guardados solo en este dispositivo, para filtrar recetas'}
        </p>
      </footer>
    </div>
  )
}
