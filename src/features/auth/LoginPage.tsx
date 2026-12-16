import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from './AuthContext'
import { AuthLayout, Field, FormError } from './AuthLayout'
import { GoogleButton } from './GoogleButton'
import { useSubmit } from './useSubmit'

/** Where to go after signing in: the page that sent the user here, or their profile */
const nextPath = (state: unknown) => (state as { from?: string } | null)?.from ?? '/profile'

export function LoginPage() {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, onSubmit } = useSubmit(async () => {
    await signIn(email, password)
    navigate(nextPath(state), { replace: true })
  })

  if (user && !busy) return <Navigate to={nextPath(state)} replace />

  return (
    <AuthLayout
      title="Hola de nuevo"
      subtitle="Entra para tener tus recetas, alergias y listas en todos tus dispositivos."
      footer={
        <p className="sub">
          ¿No tienes cuenta? <Link to="/signup">Crear cuenta</Link>
        </p>
      }
    >
      <GoogleButton />
      <form onSubmit={onSubmit} className="auth-form">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Link className="forgot" to="/forgot-password" state={{ email }}>
          ¿Has olvidado tu contraseña?
        </Link>
        <FormError message={error} />
        <button className="btn block" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </AuthLayout>
  )
}
