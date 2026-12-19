import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { DIET_LABELS, type Diet } from '../recipes/domain/recipe'
import { useAuth } from '../auth/AuthContext'
import { useProfile } from './ProfileContext'
import { AllergyChip } from './AllergyChip'
import { DeleteAccount } from './DeleteAccount'
import { MobileHeader } from '../../app/layout/MobileHeader'
import { RobotChef } from '../../shared/mascot/RobotChef'
import { Avatar } from '../../shared/ui/Avatar'
import { Icon } from '../../shared/ui/Icon'
import { uploadImage, UploadFailure } from '../../shared/media/uploadImage'
import { deleteImages } from '../../shared/media/deleteImages'
import type { UnitSystem } from '../../shared/lib/database.types'

const DIETS = Object.keys(DIET_LABELS) as Diet[]
const UNITS: [UnitSystem, string][] = [
  ['metric', 'Métricas (g, ml)'],
  ['imperial', 'Imperiales (oz, cups)'],
]
const MIN_SERVINGS = 1
const MAX_SERVINGS = 12

const message = (err: unknown) =>
  err instanceof Error && err.message ? err.message : 'Algo ha fallado. Inténtalo de nuevo.'

/** Profile and preferences (RF-05). Guests edit them on the device; signed-in users in their account too. */
export function ProfilePage() {
  const auth = useAuth()
  const profile = useProfile()
  const navigate = useNavigate()

  const [error, setError] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [consentBusy, setConsentBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const changePhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoBusy(true)
    setError(null)
    try {
      const previous = profile.avatarUrl
      const url = await uploadImage(file, 'avatar')
      try {
        await profile.updateProfile({ avatarUrl: url })
      } catch (err) {
        void deleteImages([url])
        throw err
      }
      void deleteImages([previous])
    } catch (err) {
      setError(err instanceof UploadFailure ? err.message : message(err))
    } finally {
      setPhotoBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const toggleConsent = async () => {
    setConsentBusy(true)
    try {
      await profile.setHealthConsent(!profile.healthConsent)
    } catch (err) {
      setError(message(err))
    } finally {
      setConsentBusy(false)
    }
  }

  const signOut = async () => {
    try {
      await auth.signOut()
      navigate('/', { replace: true })
    } catch (err) {
      setError(message(err))
    }
  }

  return (
    <div className="inner fade profile">
      <MobileHeader />
      <h1 className="lt">Tu perfil</h1>

      <section className="pf-card pf-id">
        <div className="pf-avatar">
          <Avatar name={profile.displayName} src={profile.avatarUrl} className="xl" />
          {profile.signedIn && (
            <>
              <button
                type="button"
                className="pf-photo"
                onClick={() => fileInput.current?.click()}
                disabled={photoBusy}
                aria-label="Cambiar foto"
              >
                <Icon name="camera" small />
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => void changePhoto(e.target.files?.[0])}
              />
            </>
          )}
        </div>
        <div className="pf-who">
          <b>{profile.displayName}</b>
          <span>
            {photoBusy ? 'Subiendo foto…' : (auth.user?.email ?? 'Sin cuenta: todo se guarda en este dispositivo')}
          </span>
        </div>
      </section>

      {!profile.signedIn && (
        <section className="pf-card pf-join">
          <RobotChef state="wave" size="96px" />
          <div>
            <h2>Guarda tu cocina en la nube</h2>
            {auth.enabled ? (
              <>
                <p className="sub">
                  Crea una cuenta y tendrás tus recetas, alergias y listas en todos tus dispositivos.
                </p>
                <div className="pf-actions">
                  <Link className="btn sm" to="/signup">
                    Crear cuenta
                  </Link>
                  <Link className="btn sm sec" to="/login" state={{ from: '/profile' }}>
                    Entrar
                  </Link>
                </div>
              </>
            ) : (
              <p className="sub">Las cuentas llegan muy pronto. Mientras tanto, todo se guarda en este dispositivo.</p>
            )}
          </div>
        </section>
      )}

      {error && (
        <p className="form-error pf-error" role="alert">
          <Icon name="alert" small />
          {error}
        </p>
      )}

      <ProfileForm key={profile.syncVersion} />

      <section className="pf-card">
        <h2>Alergias</h2>
        <p className="sub">Ocultamos las recetas que las lleven y el chef nunca te las propondrá.</p>
        <div className="pf-row">
          <AllergyChip allergies={profile.allergies} />
        </div>
        {profile.signedIn && (
          <label className="pf-consent">
            <input
              type="checkbox"
              checked={profile.healthConsent}
              disabled={consentBusy}
              onChange={() => void toggleConsent()}
            />
            <span>
              <b>Guardar mis alergias en mi cuenta</b>
              Son datos de salud. Solo tú puedes verlos y los usamos únicamente para filtrar recetas. Si lo desmarcas,
              se borran de tu cuenta y se quedan solo en este dispositivo.
            </span>
          </label>
        )}
      </section>

      {profile.signedIn && (
        <>
          <button type="button" className="btn sec block pf-out" onClick={() => void signOut()}>
            Cerrar sesión
          </button>
          <DeleteAccount />
        </>
      )}
      <p className="legal">
        <Link to="/privacy">Política de privacidad</Link>
      </p>
    </div>
  )
}

/** Name, bio and preferences. Remounted (via key) when the account's data arrives */
function ProfileForm() {
  const profile = useProfile()
  const [name, setName] = useState(profile.name)
  const [bio, setBio] = useState(profile.bio)
  const [servings, setServings] = useState(profile.householdServings)
  const [units, setUnits] = useState(profile.units)
  const [diets, setDiets] = useState(profile.diets)
  const [status, setStatus] = useState<{ busy?: boolean; saved?: boolean; error?: string }>({})

  const dirty =
    name !== profile.name ||
    bio !== profile.bio ||
    servings !== profile.householdServings ||
    units !== profile.units ||
    diets.join() !== profile.diets.join()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setStatus({ busy: true })
    try {
      await profile.updateProfile({ name, bio, householdServings: servings, units, diets })
      setStatus({ saved: true })
    } catch (err) {
      setStatus({ error: message(err) })
    }
  }

  return (
    <form className="pf-card pf-form" onSubmit={save}>
      <h2>Tus datos</h2>
      <label className="field">
        <span>Nombre</span>
        <input
          value={name}
          maxLength={60}
          autoComplete="given-name"
          placeholder="¿Cómo quieres que te llamemos?"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {profile.signedIn && (
        <label className="field">
          <span>Sobre ti</span>
          <textarea
            value={bio}
            maxLength={280}
            rows={3}
            placeholder="Una frase sobre ti y tu cocina. Se verá en tu perfil público."
            onChange={(e) => setBio(e.target.value)}
          />
          <small>{280 - bio.length} caracteres libres</small>
        </label>
      )}

      <div className="field">
        <span id="servings-label">Raciones en casa</span>
        <div className="stepper" role="group" aria-labelledby="servings-label">
          <button
            type="button"
            aria-label="Menos raciones"
            disabled={servings <= MIN_SERVINGS}
            onClick={() => setServings((n) => n - 1)}
          >
            <Icon name="minus" small />
          </button>
          <output aria-live="polite">{servings}</output>
          <button
            type="button"
            aria-label="Más raciones"
            disabled={servings >= MAX_SERVINGS}
            onClick={() => setServings((n) => n + 1)}
          >
            <Icon name="plus" small />
          </button>
        </div>
      </div>

      <div className="field">
        <span>Unidades</span>
        <div className="segc" role="radiogroup" aria-label="Unidades">
          {UNITS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={units === key}
              aria-selected={units === key}
              onClick={() => setUnits(key)}
            >
              {label}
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
              className={`chip${diets.includes(d) ? ' on' : ''}`}
              aria-pressed={diets.includes(d)}
              onClick={() => setDiets((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]))}
            >
              {diets.includes(d) && <Icon name="check" small />}
              {DIET_LABELS[d]}
            </button>
          ))}
        </div>
      </div>

      {status.error && (
        <p className="form-error" role="alert">
          <Icon name="alert" small />
          {status.error}
        </p>
      )}
      <div className="pf-save">
        <button className="btn" disabled={!dirty || status.busy}>
          {status.busy ? 'Guardando…' : 'Guardar cambios'}
        </button>
        {status.saved && !dirty && (
          <span className="pf-ok" role="status">
            <Icon name="check" small />
            Guardado
          </span>
        )}
      </div>
    </form>
  )
}
