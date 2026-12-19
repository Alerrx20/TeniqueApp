import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from './AuthContext'
import { AuthLayout, Field, FormError } from './AuthLayout'
import { GoogleButton } from './GoogleButton'
import { useSubmit } from './useSubmit'

export const MIN_PASSWORD = 8

export function SignupPage() {
  const { user, signUp } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { busy, error, onSubmit } = useSubmit(async () => {
    const needsConfirmation = await signUp(email, password, name)
    if (needsConfirmation) setSentTo(email.trim())
    else navigate('/profile', { replace: true })
  })

  if (sentTo)
    return (
      <AuthLayout
        title="Revisa tu email"
        chef="love"
        subtitle={
          <>
            Te hemos enviado un enlace a <b>{sentTo}</b> para confirmar tu cuenta. Ábrelo desde este dispositivo y
            entrarás directamente.
          </>
        }
        footer={
          <p className="sub">
            ¿Ya la has confirmado? <Link to="/login">Entrar</Link>
          </p>
        }
      >
        <p className="sub">Si no lo ves en unos minutos, mira en la carpeta de spam.</p>
      </AuthLayout>
    )

  if (user && !busy) return <Navigate to="/profile" replace />

  return (
    <AuthLayout
      title="Crea tu cuenta"
      subtitle="Guarda tus recetas y tu perfil en la nube. Lo que ya tienes en este dispositivo se viene contigo."
      footer={
        <p className="sub">
          ¿Ya tienes cuenta? <Link to="/login">Entrar</Link>
        </p>
      }
    >
      <p className="legal auth-legal">
        Al crear tu cuenta confirmas que tienes 18 años o más y que has leído la{' '}
        {/* New tab, so what is already typed in the form is not lost */}
        <Link to="/privacy" target="_blank">
          política de privacidad
        </Link>
        .
      </p>
      <GoogleButton />
      <form onSubmit={onSubmit} className="auth-form">
        <Field
          label="Nombre"
          autoComplete="given-name"
          required
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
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
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`Al menos ${MIN_PASSWORD} caracteres.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormError message={error} />
        <button className="btn block" disabled={busy}>
          {busy ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
    </AuthLayout>
  )
}
