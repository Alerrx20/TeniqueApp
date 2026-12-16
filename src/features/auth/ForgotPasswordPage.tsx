import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from './AuthContext'
import { AuthLayout, Field, FormError } from './AuthLayout'
import { useSubmit } from './useSubmit'

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState((state as { email?: string } | null)?.email ?? '')
  const [sent, setSent] = useState(false)
  const { busy, error, onSubmit } = useSubmit(async () => {
    await sendPasswordReset(email)
    setSent(true)
  })

  if (sent)
    return (
      <AuthLayout
        title="Mira tu email"
        chef="love"
        subtitle={
          <>
            Si hay una cuenta con <b>{email.trim()}</b>, te llegará un enlace para elegir una contraseña nueva.
          </>
        }
        footer={
          <p className="sub">
            <Link to="/login">Volver a entrar</Link>
          </p>
        }
      >
        <p className="sub">Si no lo ves en unos minutos, mira en la carpeta de spam.</p>
      </AuthLayout>
    )

  return (
    <AuthLayout
      title="¿Olvidaste tu contraseña?"
      chef="think"
      subtitle="Escribe tu email y te mandamos un enlace para cambiarla."
      footer={
        <p className="sub">
          ¿Te has acordado? <Link to="/login">Entrar</Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="auth-form">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <FormError message={error} />
        <button className="btn block" disabled={busy}>
          {busy ? 'Enviando…' : 'Enviar enlace'}
        </button>
      </form>
    </AuthLayout>
  )
}
