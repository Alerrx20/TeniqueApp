import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Icon } from '../../shared/ui/Icon'

const CONFIRM_WORD = 'BORRAR'

/** "Borrar mi cuenta" at the end of the profile: opens a panel where the user types a word to confirm */
export function DeleteAccount() {
  const { deleteAccount } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const confirmed = word.trim().toUpperCase() === CONFIRM_WORD

  const close = () => {
    setOpen(false)
    setWord('')
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!confirmed || busy) return
    setBusy(true)
    setError(null)
    try {
      await deleteAccount()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'No se ha podido borrar la cuenta.')
      setBusy(false)
    }
  }

  if (!open)
    return (
      <button type="button" className="pf-delete" onClick={() => setOpen(true)}>
        Borrar mi cuenta
      </button>
    )

  return (
    <form className="pf-card pf-form pf-danger" onSubmit={submit}>
      <h2>Borrar mi cuenta</h2>
      <p className="sub">
        Se borrarán para siempre tu perfil, tus alergias, tus favoritos, tus borradores y las fotos que no estén en una
        receta publicada. No se puede deshacer.
      </p>
      <p className="sub">
        Tus recetas publicadas se quedan, con sus fotos y sin tu nombre, como «Cocinero anónimo», para quienes las hayan
        guardado. Si no quieres que se queden, bórralas antes desde Mi cocina.
      </p>
      <label className="field">
        <span>Escribe {CONFIRM_WORD} para confirmar</span>
        <input
          value={word}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={busy}
          onChange={(e) => setWord(e.target.value)}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          <Icon name="alert" small />
          {error}
        </p>
      )}
      <div className="pf-actions">
        <button type="button" className="btn sec" disabled={busy} onClick={close}>
          Cancelar
        </button>
        <button className="btn" disabled={!confirmed || busy}>
          {busy ? 'Borrando…' : 'Borrar para siempre'}
        </button>
      </div>
    </form>
  )
}
