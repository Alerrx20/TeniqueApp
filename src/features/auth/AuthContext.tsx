import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AuthError, Session, User } from '@supabase/supabase-js'
import { appUrl, isBackendEnabled, supabase } from '../../shared/lib/supabase'
import { AuthFailure } from './AuthFailure'

interface AuthApi {
  /** False when Supabase is not configured: the app runs in guest mode only */
  enabled: boolean
  /** True until the stored session has been read */
  loading: boolean
  session: Session | null
  user: User | null
  /** Set after following a password-recovery email link */
  recovering: boolean
  signIn: (email: string, password: string) => Promise<void>
  /** Returns true when the account still needs to be confirmed by email */
  signUp: (email: string, password: string, name: string) => Promise<boolean>
  signInWithGoogle: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Deletes the account and everything in it, for good, and signs out */
  deleteAccount: () => Promise<void>
}

const Ctx = createContext<AuthApi | null>(null)

/** Supabase error codes shown to the user in Spanish */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El email o la contraseña no son correctos.',
  email_not_confirmed: 'Aún no has confirmado tu email. Revisa tu bandeja de entrada.',
  user_already_exists: 'Ya hay una cuenta con ese email. Prueba a entrar.',
  email_exists: 'Ya hay una cuenta con ese email. Prueba a entrar.',
  weak_password: 'La contraseña es demasiado débil. Usa al menos 8 caracteres, con letras y números.',
  same_password: 'La nueva contraseña tiene que ser distinta de la anterior.',
  over_email_send_rate_limit: 'Hemos enviado demasiados emails. Espera unos minutos y vuelve a intentarlo.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
  validation_failed: 'Revisa que el email esté bien escrito.',
  email_address_invalid: 'Ese email no es válido.',
  signup_disabled: 'El registro está cerrado por ahora.',
}

function fail(error: AuthError | null): void {
  if (!error) return
  console.error(error)
  throw new AuthFailure(
    (error.code && MESSAGES[error.code]) ||
      (error.status === 0 || error.name === 'AuthRetryableFetchError'
        ? 'No hay conexión. Inténtalo de nuevo.'
        : 'Algo ha fallado. Inténtalo de nuevo.'),
  )
}

function client() {
  if (!supabase) throw new AuthFailure('Las cuentas aún no están activadas en esta versión.')
  return supabase
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isBackendEnabled)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') setRecovering(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const api = useMemo<AuthApi>(
    () => ({
      enabled: isBackendEnabled,
      loading,
      session,
      user: session?.user ?? null,
      recovering,
      signIn: async (email, password) => {
        const { error } = await client().auth.signInWithPassword({ email: email.trim(), password })
        fail(error)
      },
      signUp: async (email, password, name) => {
        const { data, error } = await client().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: appUrl('/') },
        })
        fail(error)
        return !data.session
      },
      signInWithGoogle: async () => {
        const { error } = await client().auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: appUrl('/') },
        })
        fail(error)
      },
      sendPasswordReset: async (email) => {
        const { error } = await client().auth.resetPasswordForEmail(email.trim(), {
          redirectTo: appUrl('/new-password'),
        })
        fail(error)
      },
      updatePassword: async (password) => {
        const { error } = await client().auth.updateUser({ password })
        fail(error)
        setRecovering(false)
      },
      signOut: async () => {
        const { error } = await client().auth.signOut()
        fail(error)
      },
      deleteAccount: async () => {
        const { error } = await client().functions.invoke('delete-account', { body: { confirm: 'BORRAR' } })
        if (error) {
          console.error('[auth] account not deleted', error)
          throw new AuthFailure('No se ha podido borrar la cuenta. Inténtalo de nuevo.')
        }
        // The account is gone: only this device's session is left to clear
        const { error: signOutError } = await client().auth.signOut({ scope: 'local' })
        if (signOutError) console.error('[auth] sign out after deleting', signOutError)
      },
    }),
    [loading, session, recovering],
  )

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}
