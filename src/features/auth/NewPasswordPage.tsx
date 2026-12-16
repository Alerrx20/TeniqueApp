import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from './AuthContext'
import { AuthFailure } from './AuthFailure'
import { AuthLayout, Field, FormError } from './AuthLayout'
import { MIN_PASSWORD } from './SignupPage'
import { useSubmit } from './useSubmit'

/** Landing page of the password-recovery email: the link signs the user in, then they pick a new password */
export function NewPasswordPage() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const { busy, error, onSubmit } = useSubmit(async () => {
    if (password !== repeat) throw new AuthFailure('Las dos contraseñas no coinciden.')
    await updatePassword(password)
    navigate('/profile', { replace: true })
  })

  if (loading) return <AuthLayout title="Un momento…" chef="think" />

  if (!user)
    return (
      <AuthLayout
        title="El enlace ha caducado"
        chef="alert"
        subtitle="Los enlaces para cambiar la contraseña solo valen una vez y durante un rato. Pide uno nuevo."
      >
        <Link className="btn block" to="/forgot-password">
          Pedir otro enlace
        </Link>
      </AuthLayout>
    )

  return (
    <AuthLayout title="Elige una contraseña nueva" chef="stir">
      <form onSubmit={onSubmit} className="auth-form">
        <Field
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`Al menos ${MIN_PASSWORD} caracteres.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Field
          label="Repítela"
          type="password"
          autoComplete="new-password"
          required
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
        />
        <FormError message={error} />
        <button className="btn block" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </AuthLayout>
  )
}
